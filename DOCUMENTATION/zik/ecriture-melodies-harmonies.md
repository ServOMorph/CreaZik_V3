# Écriture des mélodies et harmonies

Lecture de `webradio/zik.js` et pages de licence le 2026-12-29. Mêmes marques de fiabilité que le [sommaire](README.md) : [S] page lue, [A] avis de l'auteur non vérifié. Aucun code écrit ni exécuté. La correspondance émotion vers mode et grille d'accords est traitée à part.

## Recommandation

**Génération par règles, en JavaScript dans Zik, à partir d'une grille d'accords ; le rythme reste celui de la grille existante, seules les hauteurs sont calculées. La qualité vient d'un petit jeu de motifs écrits à la main par l'IA. Les notes produites sont enregistrées en degrés dans chaque bloc**, ce qui les rend modifiables plus tard au piano roll.

## Comparaison

| Méthode | Effort | Suit un changement d'émotion | Risques | Verdict |
|---|---|---|---|---|
| Écriture à la main par l'IA (notes en données) | moyen, puis à refaire à chaque morceau ou grille | non | 15 rythmes x 5 blocs x 3 pistes à tenir cohérents ; fausses notes non détectées sans contrôle | Seulement pour les motifs |
| **Règles + motifs** | moyen (une fois), 150 à 250 lignes [A] | oui | mélodie mécanique si les motifs sont pauvres | **Retenu** |
| Import MIDI / banques de grilles | moyen (parseur, tri, conversion) | non pour les mélodies | droits sur les œuvres sources ; notes à recaler sur les rythmes de Zik | Grilles : source d'inspiration. Mélodies : non |
| Bibliothèque de théorie (Tonal) | faible à moyen | ne compose rien | pas d'outil de build dans Zik pour l'assembler | Inutile : modes et accords tiennent en quelques tables |
| Modèle local dans le navigateur (Magenta.js) | fort | partiellement | poids hébergés hors site, bloqués par `connect-src 'self'` ; coût sur téléphone | Non |
| Modèle MIDI sur le PC (SkyTNT midi-model) | fort | non, hors ligne | GPU, conversion MIDI, résultat à trier | Non pour l'instant |
| LLM local (Ollama) produisant du JSON | moyen | non, hors ligne | qualité musicale non testée ; sortie à valider note par note | Non ; éventuellement pour proposer des motifs |

### Licences lues à la source

| Ressource | Licence | Remarque |
|---|---|---|
| Tonal | MIT, v6.20.2, 1,13 Mo décompressé, 26 paquets [S] https://registry.npmjs.org/tonal/latest | |
| free-midi-chords | MIT [S] https://raw.githubusercontent.com/ldrolez/free-midi-chords/main/LICENSE | Progressions étiquetées par humeur, export JSON [S] https://github.com/ldrolez/free-midi-chords |
| Lakh MIDI Dataset | CC-BY 4.0 pour la collection [S] https://colinraffel.com/projects/lmd/ | L'attribution par fichier n'est pas faisable selon son auteur ; droits des morceaux non couverts [A] |
| POP909 | MIT [S] https://raw.githubusercontent.com/music-x-lab/POP909-Dataset/master/LICENSE | Chansons pop existantes [S] : la licence du dépôt ne donne pas de droits sur les compositions [A] |
| Magenta.js | Apache-2.0 [S] https://raw.githubusercontent.com/magenta/magenta-js/master/LICENSE | Poids sur Google Cloud Storage [S] ; leur licence n'est pas indiquée sur la page lue https://github.com/magenta/magenta-js/tree/master/music |
| SkyTNT midi-model | code et poids Apache-2.0 [S] https://github.com/SkyTNT/midi-model , https://huggingface.co/skytnt/midi-model-tv2o-medium | Entraîné sur de grandes collections de MIDI [S] |

`@tonejs/midi` (MIT) : voir [bibliotheques-et-samples.md](bibliotheques-et-samples.md).

## Ce que le code impose

| Constat dans `zik.js` | Conséquence |
|---|---|
| `copy()` convertit chaque pas en booléen | Les notes ne peuvent pas être stockées dans `grid` : champ séparé |
| `parsePlaylist()`, `addBlock()` et la duplication de bloc reconstruisent `{label, grid}` | Les nouveaux champs d'un bloc seraient perdus : à étendre |
| Le chargement depuis « Mes playlists » ne reprend que `title` et `blocks` | Le champ `harmony` du morceau serait perdu |
| `sync()` n'écrit que `grid` ; `saveSession()` ne garde que la grille libre ; un pattern est `{name, tracks, ...}` | Harmonie et notes à ajouter aux trois |
| `pad()` joue toujours `[1, 1.189, 1.498, 2]` (accord mineur) | Faux sur un accord majeur : la voix doit recevoir les fréquences |
| `bass()` et `pad()` lisent une hauteur fixe dans les réglages | Le réglage « hauteur » devient un choix de registre (octave) |
| Il n'existe aucune voix de mélodie | À créer (piste « Mélodie »), sinon l'harmonie reste basse + nappe |
| Un bloc fait 32 pas, soit 2 mesures ; un morceau, 10 mesures | Grille de 2 ou 4 accords par bloc [A] |

## Format de données recommandé

Champs ajoutés et facultatifs ; `grid` et `tracks` ne changent pas.

```js
playlist = {
  title, bpm, settings, volumes,
  harmony: {tonic: 9, mode: 'aeolian', emotion: 'nostalgie'},
  blocks: [{
    label: 'Rythme',
    grid,
    chords: [[0, 'i'], [8, 'VI'], [16, 'III'], [24, 'VII']],
    notes: {
      bass: [[0, 0, 3], [6, 4, 2]],
      lead: [[0, 7, 4], [4, 9, 2], [8, 12, 6]]
    }
  }]
}
```

- `tonic` : 0 à 11 (do = 0).
- `chords` : `[pas de début, chiffrage romain]`. Majuscule = majeur, minuscule = mineur, suffixes `°`, `7`, `maj7`, préfixe `b`.
- `notes` : `[pas, degré, durée en pas, altération facultative]`. Degré 0 = tonique au registre de la piste, 7 = octave au-dessus, négatifs permis.
- Hauteur : `midi = base + tonic + mode[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7) + alt`.
- La nappe n'a pas de `notes` : elle joue l'accord courant.
- `grid[piste]` reste à `true` aux débuts de note : animation des noms, boutons de remplissage et affichage inchangés.
- Sans `harmony`, le son est celui d'aujourd'hui : les sauvegardes existantes ne bougent pas.

Pourquoi des degrés plutôt que des notes MIDI : changer de tonalité ou de mode ne demande aucune réécriture, et la conversion vers un piano roll (hauteur absolue) est directe dans les deux sens. Limite : changer la grille d'accords ne déplace pas les notes déjà écrites ; il faut régénérer. Un drapeau `manual: true` sur le bloc protège alors les notes retouchées à la main.

Taille : quelques Ko par morceau, sans enjeu pour `localStorage` [A].

## Règles de génération [A]

| Piste | Règle de départ |
|---|---|
| Basse | Rythme = `grid.bass`. Fondamentale sur le premier pas de chaque accord ; ailleurs fondamentale, quinte ou octave ; note de passage facultative avant un changement |
| Nappe | Accord complet à chaque changement, tenu jusqu'au suivant, renversement le plus proche du précédent |
| Mélodie | Motif d'une mesure (rythme et contour) pris dans 8 à 12 motifs ; notes de l'accord sur les temps, notes de la gamme entre eux ; saut de plus d'une quarte suivi d'un retour en sens inverse |
| Structure | Intro : nappe seule. Variation : même motif, fin modifiée. Fin : tonique tenue |

Tirage avec une graine : la génération est reproductible, et un bouton « autre mélodie » change la graine. Le résultat est écrit dans `notes` : une évolution du générateur ne modifie pas les morceaux enregistrés.

## Risques

- Qualité musicale : des règles donnent un résultat juste mais pas forcément mémorable. Seule l'écoute tranche ; faire valider un morceau avant de traiter les quinze.
- Perte de données si un seul des points de recopie du tableau ci-dessus est oublié.
- Un preset rechargé après mise à jour diffère de sa copie enregistrée : `keepDraft` le traitera comme modifié et le gardera en brouillon.
- `zik.js` est un seul bloc de plus de 1100 lignes : placer théorie et génération dans un fichier à part (`zik-harmonie.js`), à déclarer dans `STATIC_FILES` de `server.py`.

## Étapes

| # | Étape | Effort | Contrôle |
|---|---|---|---|
| 1 | Format : conserver `harmony`, `chords`, `notes` à travers copie, sauvegarde, chargement, session | faible à moyen | aller-retour enregistrer / recharger ; anciennes sauvegardes intactes |
| 2 | Théorie (modes, chiffrage, degré vers fréquence) et voix `bass` / `pad` pilotées en hauteur et durée | moyen | tests des conversions |
| 3 | Générateur basse et nappe sur un seul morceau | faible à moyen | écoute par l'utilisateur |
| 4 | Voix et piste « Mélodie », motifs, génération | moyen | écoute ; test : sur chaque temps, la note appartient à l'accord courant |
| 5 | Choix de l'émotion et grilles associées, application aux 15 rythmes | faible | écoute des 15 |
| 6 | Piano roll sur `notes` | fort | plus tard |
