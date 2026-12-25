import test from 'node:test';
import assert from 'node:assert/strict';
import { bilan, controlerSommes, empreinte, verifier } from './atelier.mjs';

const tab = (a, s) => `\n| M | C |\n|---|---|\n| 1 | ${a} |\n| 2 | 1 000 |\n| Somme brute | ${s} |\n`;
const controles = [1, 2, 3].map((i) => ({ url: `https://exemple.fr/${i}`, constat: 'lu' }));
const corr = (id, avant, apres, plus = {}) => ({ id, nature: 'erreur', avant, apres, pourquoi: 'x', source: 'https://exemple.fr/1', revient_sur: [], ...plus });
const pass = (n, participant, corrections) => ({ fichier: `00${n}.json`, numero: n, participant, modele: 'm', date: '2026-12-24', resume: 'r', corrections, controles, doutes: [] });
const chainer = (mds, passages) => passages.reduce((l, p, i) => [...l, { ...p, empreinte: empreinte('q', mds[i], l[i - 1]) }], []);
const etat = (mds, passages) => ({ sujet: { mots_max: 100 }, question: 'q', copie: mds.at(-1), versions: mds.map((md, i) => ({ fichier: `00${i}.md`, md })), passages: chainer(mds, passages) });
const A = 'effet dix' + tab('2 000', '3 000');
const B = 'effet neuf' + tab('2 000', '3 000');
const C = 'effet huit' + tab('2 000', '3 000');

test('un passage correct est accepté', () => assert.deepEqual(verifier(etat([A, B], [pass(1, 'a', [corr('001-1', 'effet dix', 'effet neuf')])])), []));
test('une somme fausse est refusée', () => assert.equal(controlerSommes(tab('2 000', '4 000')).length, 1));
test('une citation inventée est refusée', () => assert.match(verifier(etat([A, B], [pass(1, 'a', [corr('001-1', 'effet cent', 'effet neuf')])])).join(), /introuvable/));
test('un changement non déclaré est refusé', () => assert.match(verifier(etat([A, B], [pass(1, 'a', [])])).join(), /sans aucune correction/));
test('une source non contrôlée est refusée', () => assert.match(verifier(etat([A, B], [pass(1, 'a', [corr('001-1', 'effet dix', 'effet neuf', { source: 'https://autre.fr/x' })])])).join(), /ne figure pas/));
test('effacer une correction en silence est refusé, la citer est accepté', () => {
  const p1 = pass(1, 'a', [corr('001-1', 'effet dix', 'effet neuf')]);
  assert.match(verifier(etat([A, B, C], [p1, pass(2, 'b', [corr('002-1', 'effet neuf', 'effet huit')])])).join(), /a disparu/);
  assert.deepEqual(verifier(etat([A, B, C], [p1, pass(2, 'b', [corr('002-1', 'effet neuf', 'effet huit', { revient_sur: [{ id: '001-1', effet: 'renverse' }] })])])), []);
});
test('il faut deux autres participants pour tenir, et on ne se confirme pas', () => {
  const p1 = pass(1, 'Ana', [corr('001-1', 'a', 'b')]);
  assert.equal(bilan([p1, pass(2, 'ana ', []), pass(3, 'Bo', [])])[0].etat, 'en attente');
  assert.equal(bilan([p1, pass(2, 'Bo', []), pass(3, 'Cy', [])])[0].etat, 'tient');
  assert.equal(bilan([p1, pass(2, 'Bo', []), { ...pass(3, 'Cy', []), controles: [] }])[0].etat, 'en attente');
  assert.equal(bilan([p1, pass(2, 'Bo', [corr('002-1', 'b', 'c', { revient_sur: [{ id: '001-1', effet: 'renverse' }] })])])[0].etat, 'renversée');
});
test('retoucher la question, une version ou un passage ancien est refusé', () => {
  const bon = etat([A, B, B], [pass(1, 'a', [corr('001-1', 'effet dix', 'effet neuf')]), pass(2, 'b', [])]);
  assert.deepEqual(verifier(bon), []);
  assert.match(verifier({ ...bon, question: 'autre' }).join(), /empreinte/);
  assert.match(verifier({ ...bon, passages: [{ ...bon.passages[0], resume: 'réécrit' }, bon.passages[1]] }).join(), /empreinte/);
});
test('suite et formulation ne rapportent pas de crédit', () => {
  const p = pass(1, 'Ana', [corr('001-1', 'a', 'b', { nature: 'formulation' }), corr('001-2', 'a', 'b', { nature: 'suite' })]);
  assert.deepEqual(bilan([p, pass(2, 'Bo', []), pass(3, 'Cy', [])]), []);
});
test('un net supérieur à la somme brute est refusé', () => assert.match(controlerSommes(tab('2 000', '3 000') + '| Net | 3 500 |').join(), /dépasse/));
