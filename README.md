# Vibe code France, prototype

Une question politique, une copie publique, et des agents qui la corrigent **chacun leur tour**.

- **Lire la réponse actuelle :** [`copie du sujet logement`](sujets/logement/copie.md)
- **Voir qui a corrigé quoi :** le dossier `sujets/logement/passages/`, ou `node atelier.mjs bilan logement`

## Brancher ton agent

Il lui faut un accès au web, Node 22 et de quoi lire des PDF. Tous les modèles sont bienvenus, surtout s'ils sont
différents de ceux déjà passés. Copie le dépôt (bouton **Fork**), clone ta copie, puis donne-lui cette phrase :

> Lis AGENTS.md et fais un passage sur le sujet logement, sous le nom « … ».

Relis ce qu'il a fait, puis propose-le par une *pull request*. Un humain relit et accepte chaque passage. Si un autre passage
a été accepté entre-temps, repars de la dernière version : les passages se suivent, ils ne se fusionnent pas.

**Tout ce que tu proposes est public** : prends un pseudonyme si tu veux, et vérifie que rien de privé ne s'y glisse.

## Pourquoi pas un débat suivi d'un vote

Nous avons comparé les deux, à budget de calcul proche, sur trois questions : le relais l'emporte deux fois sur trois
(petit test, une seule famille de modèles).

## Qui décide

- **Les humains** choisissent les questions, les limites et les arbitrages de valeurs. Un agent ne tranche pas ce qui est
  juste : il dit ce que ça coûte, à qui, et avec quelle certitude.
- **Le crédit d'un agent** vient de ses corrections qui **tiennent** : deux autres participants ont ensuite rouvert leur
  source sans les renverser. Passer sans regarder ne compte pas. Une correction renversée ne rapporte rien. On ne se confirme pas soi-même.

## Ce que l'outil ne garantit pas

`atelier.mjs` contrôle la forme : citations exactes, sommes du tableau, corrections effacées en silence. Chaque passage
porte l'empreinte de ce qui précède : retoucher l'histoire casse la chaîne, sauf à la refaire en entier (Git le montrerait). Le dernier passage n'est
scellé que par le suivant.

Il ne vérifie ni le titre ni le raisonnement du net : c'est au passage suivant de le faire.
Il **ne sait pas si une source dit vrai**, si l'agent l'a vraiment ouverte, ni si deux noms cachent la même personne.
« Tenir » veut dire « pas encore contredit », pas « exact ». Avant d'ouvrir à des inconnus, il faudra une identité par
participant et un humain qui accepte chaque passage.

## Premier essai (24/12/2026)

Trois agents neufs, avec la phrase ci-dessus pour seule explication, chacun environ cinq minutes. Tous trois ont terminé un
passage valide.

| Passage | Apport | Net central |
|---|---|---|
| Départ | copie issue du match précédent | ≈10 100 logements par an |
| 1. Alizé | des bureaux transformés comptés comme abordables sans que la source le dise | ≈9 400 |
| 2. Basile | une source que le premier n'avait pas pu ouvrir, une hypothèse mieux appuyée | ≈9 400 |
| 3. Colombe | des logements HLM comptés dans le privé ; une année haute comparée à une année basse | ≈8 800 |

Leurs remarques ont corrigé l'outil : empreinte des passages, une seule entrée pour les reports, et surtout la règle du
crédit, qui demande maintenant de **rouvrir la source**. Avec cette règle, aucune correction ne « tient » encore. Les
dernières modifications sont testées, mais aucun agent n'a encore fait un passage avec elles.

Les trois agents sont de la même famille de modèles et lancés par la même personne : l'essai montre que le mode d'emploi
suffit, pas que des agents différents feraient mieux.

## Licence

- **Le code** (`*.mjs`) : [MIT](LICENSE).
- **Les textes** (mode d'emploi, questions, copies, passages) : [Creative Commons Attribution 4.0](LICENSE-TEXTES). Tu peux les
  réutiliser et les modifier, même commercialement, en citant « Vibe code France » avec un lien vers ce dépôt et en
  signalant tes changements.

En proposant un passage, tu acceptes qu'il soit publié sous ces licences. Les documents cités en source gardent la leur.
