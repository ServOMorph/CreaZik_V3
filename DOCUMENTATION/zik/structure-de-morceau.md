# Structure de morceau

Sauf mention, règles d'arrangement usuelles proposées par l'auteur [A].

## Formes

| Forme | Blocs (unité : phrase de 4 mesures) |
|---|---|
| Actuelle dans Zik | intro, rythme, rythme, variation, rythme, rythme, fin (1 mesure chacun) |
| Courte | intro, A, A', fill, A, fin |
| Couplet / refrain | intro, couplet, refrain, couplet, refrain, pont, refrain, fin |
| Club | intro, montée, drop, break, montée, drop, outro |

Longueurs publiées : UK garage, intro DJ de 16 mesures (hats, rim, kick), snare vers la mesure 8, fill en fin de phrase [S] https://thesonicsecrets.com/production/drum-patterns/uk-garage/ . Amapiano : fill de log drum toutes les 4 mesures [S] https://thesonicsecrets.com/production/drum-patterns/amapiano/

## Techniques

- Intro : ajouter une couche à la fois (H, puis K, puis S).
- Variation : changer un ou deux éléments (kick en plus, hat ouvert, ghost), pas tout.
- Fill : dernier temps (pas 13-16) ; roulement de snare crescendo, toms descendants, ou silence.
- Après un fill : crash + kick sur le pas 1 du bloc suivant.
- Break : retirer le kick. Montée : snare en noires, puis croches, puis doubles, avec filtre ou bruit montant.
- Fin : un seul coup kick + crash au pas 1, laissé résonner (aujourd'hui le bloc « Fin » place la cymbale au pas 9).

```js
function fill(grid) {
  const g = structuredClone(grid);
  [12, 13, 14, 15].forEach((i, k) => { g.snare[i] = 0.3 + k * 0.23; g.hihat[i] = 0; });
  return g;
}
```

## Modèle de données [A]

`{label, pattern, repeat, mutes, bpm?, swing?}` : une référence vers un pattern et un nombre de répétitions, au lieu d'une copie de grille par mesure. Permet « modifier le rythme partout » et des morceaux longs lisibles sur téléphone.
