#!/usr/bin/env node
// Contrôle un relais de corrections. Aucune dépendance. Usage : node atelier.mjs <commencer|finir|verifier|bilan> <sujet>
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const NATURES = ['erreur', 'estimation', 'manque', 'formulation', 'suite'];
const plat = (s) => s.normalize('NFC').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
const num = (n) => String(n).padStart(3, '0');
const estUrl = (u) => typeof u === 'string' && /^https?:\/\/[^\s/]+\.[^\s]+$/.test(u);
const texte = (s) => typeof s === 'string' && s.trim() !== '';
const nom = (s) => plat(String(s)).toLowerCase();

/** Empreinte de tout ce qui précède un passage : question, version de départ et passage d'avant (qui porte la sienne). */
export function empreinte(question, version, passageAvant) {
  const h = createHash('sha256');
  for (const t of [question, version, passageAvant ? JSON.stringify({ ...passageAvant, fichier: undefined }) : '']) h.update(`${t.length}:${t}`);
  return h.digest('hex').slice(0, 16);
}

export function compterMots(md) {
  return md.replace(/\]\([^)]*\)/g, ']').split(/\s+/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;
}

function nombre(cellule) {
  const s = cellule.replace(/[*≈+\s\u00a0\u202f]/g, '').replace('−', '-').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

/** Vérifie que la ligne « Somme brute » est bien la somme des lignes au-dessus. */
export function controlerSommes(md) {
  const erreurs = [];
  let lignes = [];
  let vues = 0;
  let brute = null;
  for (const ligne of md.split('\n')) {
    if (!ligne.trim().startsWith('|')) { lignes = []; brute = null; continue; }
    const c = ligne.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
    if (/^[*\s]*somme brute/i.test(c[0])) {
      vues++;
      brute = c;
      for (let i = 1; i < c.length; i++) {
        const annonce = nombre(c[i]);
        const valeurs = lignes.map((l) => nombre(l[i] ?? ''));
        if (annonce === null) continue;
        if (valeurs.includes(null)) { erreurs.push(`Tableau, colonne ${i + 1} : une valeur n'est pas un nombre.`); continue; }
        const somme = valeurs.reduce((a, b) => a + b, 0);
        if (Math.abs(somme - annonce) > 0.0051) erreurs.push(`Tableau, colonne ${i + 1} : somme annoncée ${annonce}, calculée ${Number(somme.toFixed(2))}.`);
      }
    } else if (brute && /^[*\s]*net/i.test(c[0])) {
      for (let i = 1; i < c.length; i++) {
        const [net, avant] = [nombre(c[i]), nombre(brute[i] ?? '')];
        if (net !== null && avant !== null && net > avant) erreurs.push(`Tableau, colonne ${i + 1} : le net (${net}) dépasse la somme brute (${avant}).`);
      }
    } else if (!/^[-: ]+$/.test(c.join(''))) {
      if (c.slice(1).some((x) => nombre(x) !== null)) lignes.push(c);
    }
  }
  if (vues === 0) erreurs.push('Tableau : ligne « Somme brute » absente.');
  return erreurs;
}

export function lire(dossier) {
  const f = (sous, ext) => readdirSync(join(dossier, sous)).filter((x) => x.endsWith(ext)).sort();
  return {
    sujet: JSON.parse(readFileSync(join(dossier, 'sujet.json'), 'utf8')),
    question: readFileSync(join(dossier, 'question.md'), 'utf8'),
    copie: readFileSync(join(dossier, 'copie.md'), 'utf8'),
    versions: f('versions', '.md').map((x) => ({ fichier: x, md: readFileSync(join(dossier, 'versions', x), 'utf8') })),
    passages: f('passages', '.json').map((x) => {
      try { return { fichier: x, ...JSON.parse(readFileSync(join(dossier, 'passages', x), 'utf8')) }; }
      catch (e) { throw new Error(`passages/${x} : JSON illisible (${e.message})`); }
    }),
  };
}

export function verifier({ sujet, question, copie, versions, passages }) {
  const erreurs = [];
  const dire = (p, m) => erreurs.push(`Passage ${p.fichier} : ${m}`);
  versions.forEach((v, i) => { if (v.fichier !== `${num(i)}.md`) erreurs.push(`Version inattendue : ${v.fichier} (attendu ${num(i)}.md).`); });
  if (versions.length !== passages.length + 1) erreurs.push(`${passages.length} passage(s) pour ${versions.length} version(s) : il faut une version de plus que de passages.`);
  if (erreurs.length) return erreurs;
  if (copie !== versions.at(-1).md) erreurs.push('copie.md diffère de la dernière version : lance « finir ».');

  const connues = new Map();
  const remplacees = new Set();
  passages.forEach((p, i) => {
    const n = num(i + 1);
    if (p.fichier !== `${n}.json` || p.numero !== i + 1) dire(p, `numéro attendu ${i + 1}.`);
    if (p.empreinte !== empreinte(question, versions[i].md, passages[i - 1])) dire(p, "empreinte différente : la question, une ancienne version ou un ancien passage a été modifié.");
    for (const champ of ['participant', 'modele', 'resume']) if (!texte(p[champ])) dire(p, `« ${champ} » est vide.`);
    if (!/^\d{4}-\d\d-\d\d$/.test(p.date ?? '')) dire(p, 'date attendue AAAA-MM-JJ.');
    if (!Array.isArray(p.corrections) || !Array.isArray(p.controles) || !Array.isArray(p.doutes)) return dire(p, 'corrections, controles et doutes doivent être des listes.');
    if (new Set(p.controles.map((c) => c?.url)).size < 3) dire(p, 'au moins trois sources différentes à contrôler.');
    p.controles.forEach((c) => { if (!estUrl(c?.url) || !texte(c?.constat)) dire(p, 'un contrôle doit avoir une url et un constat.'); });
    const ouvertes = new Set(p.controles.map((c) => c?.url));
    const avant = plat(versions[i].md);
    const apres = plat(versions[i + 1].md);
    if (p.corrections.length === 0 && avant !== apres) dire(p, 'la copie a changé sans aucune correction déclarée.');
    if (p.corrections.length > 0 && avant === apres) dire(p, 'des corrections sont déclarées mais la copie est identique.');

    const declarees = new Set();
    p.corrections.forEach((c, k) => {
      const id = `${n}-${k + 1}`;
      if (c.id !== id) dire(p, `identifiant « ${c.id} », attendu ${id}.`);
      if (!NATURES.includes(c.nature)) dire(p, `${id} : nature inconnue « ${c.nature} ».`);
      if (!texte(c.pourquoi)) dire(p, `${id} : « pourquoi » est vide.`);
      if (!texte(c.avant) && !texte(c.apres)) dire(p, `${id} : avant et apres sont vides.`);
      if (texte(c.avant) && !avant.includes(plat(c.avant))) dire(p, `${id} : « avant » introuvable dans la version précédente.`);
      if (texte(c.apres) && !apres.includes(plat(c.apres))) dire(p, `${id} : « apres » introuvable dans la nouvelle version.`);
      if (c.source && !ouvertes.has(c.source)) dire(p, `${id} : la source ne figure pas dans les contrôles.`);
      const liens = Array.isArray(c.revient_sur) ? c.revient_sur : [];
      if ((c.nature === 'erreur' || liens.some((l) => l?.effet === 'renverse')) && !estUrl(c.source)) dire(p, `${id} : source obligatoire.`);
      liens.forEach((l) => {
        if (!connues.has(l?.id)) dire(p, `${id} : revient sur une correction inconnue « ${l?.id} ».`);
        if (!['renverse', 'prolonge'].includes(l?.effet)) dire(p, `${id} : effet attendu « renverse » ou « prolonge ».`);
        declarees.add(l?.id);
      });
    });
    for (const [id, c] of connues) {
      if (declarees.has(id)) remplacees.add(id);
      else if (!remplacees.has(id) && texte(c.apres) && !apres.includes(plat(c.apres))) dire(p, `la correction ${id} a disparu sans être citée dans « revient_sur ».`);
    }
    p.corrections.forEach((c) => { if (c.nature !== 'suite') connues.set(c.id, c); });
  });

  erreurs.push(...controlerSommes(copie));
  const mots = compterMots(copie);
  if (mots > sujet.mots_max) erreurs.push(`Copie trop longue : ${mots} mots pour ${sujet.mots_max}.`);
  return erreurs;
}

/** Une correction tient quand deux AUTRES participants ont ensuite rouvert sa source sans la renverser. */
export function bilan(passages) {
  const corrections = [];
  passages.forEach((p, i) => {
    for (const c of p.corrections) {
      if (['suite', 'formulation'].includes(c.nature)) continue; // utiles, mais sans crédit
      const suivants = passages.slice(i + 1);
      const renversee = suivants.some((s) => nom(s.participant) !== nom(p.participant)
        && s.corrections.some((x) => (x.revient_sur ?? []).some((l) => l.id === c.id && l.effet === 'renverse')));
      const retiree = suivants.some((s) => nom(s.participant) === nom(p.participant)
        && s.corrections.some((x) => (x.revient_sur ?? []).some((l) => l.id === c.id && l.effet === 'renverse')));
      const relecteurs = new Set(suivants.filter((s) => c.source && s.controles.some((x) => x.url === c.source)).map((s) => nom(s.participant)).filter((x) => x !== nom(p.participant)));
      const etat = renversee ? 'renversée' : retiree ? 'retirée' : relecteurs.size >= 2 ? 'tient' : 'en attente';
      corrections.push({ id: c.id, participant: p.participant, etat, relectures: relecteurs.size, source: c.source, pourquoi: c.pourquoi });
    }
  });
  return corrections;
}

function main([commande, sujet, participant, modele]) {
  const racine = dirname(fileURLToPath(import.meta.url));
  const aide = 'Usage : node atelier.mjs commencer <sujet> "<nom public>" "<modèle>" | finir <sujet> | verifier <sujet> | bilan <sujet>';
  if (!['commencer', 'finir', 'verifier', 'bilan'].includes(commande) || !/^[a-z0-9-]+$/.test(sujet ?? '')) throw new Error(aide);
  const dossier = join(racine, 'sujets', sujet);
  if (!existsSync(dossier)) throw new Error(`Sujet inconnu : ${sujet}`);
  const etat = lire(dossier);
  const { versions, passages } = etat;

  if (commande === 'commencer') {
    if (!texte(participant) || !texte(modele)) throw new Error(aide);
    if (passages.length >= versions.length) throw new Error(`Le passage ${passages.at(-1).fichier} est déjà ouvert : remplis-le puis « finir ».`);
    const n = passages.length + 1;
    const vide = { numero: n, participant, modele, date: new Date().toISOString().slice(0, 10), resume: '', empreinte: empreinte(etat.question, versions.at(-1).md, passages.at(-1)), corrections: [], controles: [], doutes: [] };
    writeFileSync(join(dossier, 'passages', `${num(n)}.json`), JSON.stringify(vide, null, 2) + '\n');
    console.log(`Passage ouvert : sujets/${sujet}/passages/${num(n)}.json`);
    console.log(`Copie : ${compterMots(etat.copie)} mots sur ${etat.sujet.mots_max}.`);
    const aRelire = bilan(passages).filter((c) => c.etat === 'en attente' && nom(c.participant) !== nom(participant));
    if (aRelire.length) console.log('Corrections qui attendent une relecture (rouvre leur source) :');
    for (const c of aRelire) console.log(`- ${c.id} (${c.relectures}/2) ${c.source ?? 'sans source : ne peut pas tenir'}`);
    return;
  }
  if (commande === 'finir') {
    if (passages.length !== versions.length) throw new Error('Aucun passage ouvert : lance « commencer ».');
    const candidat = { ...etat, versions: [...versions, { fichier: `${num(passages.length)}.md`, md: etat.copie }] };
    const erreurs = verifier(candidat);
    const depart = plat(versions.at(-1).md);
    for (const c of passages.at(-1).corrections ?? []) {
      if (texte(c.avant) && depart.split(plat(c.avant)).length > 2) erreurs.push(`${c.id} : « avant » apparaît plusieurs fois, cite un extrait plus long.`);
    }
    if (erreurs.length) throw new Error(erreurs.join('\n'));
    copyFileSync(join(dossier, 'copie.md'), join(dossier, 'versions', `${num(passages.length)}.md`));
    return console.log(`Passage ${num(passages.length)} terminé. ${compterMots(etat.copie)} mots.`);
  }
  if (passages.length === versions.length) throw new Error(`Passage ${num(passages.length)} encore ouvert : remplis-le puis lance « finir ».`);
  const erreurs = verifier(etat);
  if (erreurs.length) throw new Error(erreurs.join('\n'));
  if (commande === 'verifier') return console.log(`Tout est en ordre : ${passages.length} passage(s), ${compterMots(etat.copie)} mots.`);
  for (const c of bilan(passages)) console.log(`${c.id}  ${c.etat} (${c.relectures}/2)  ${c.participant} : ${c.pourquoi}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
