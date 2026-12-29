# Séquenceur et groove

## Look-ahead [S] https://web.dev/articles/audio-scheduling

Un minuteur JS se réveille souvent et programme en avance sur l'horloge audio (`ctx.currentTime`). Valeurs de départ : intervalle 25 ms, horizon 100 ms. Horizon plus long : plus robuste aux blocages, changements de tempo plus lents. Zik applique déjà ce schéma.

En arrière-plan, les minuteurs sont ralentis et iOS interrompt le contexte : voir `ios-export-midi.md`.

## Swing

- 50 % = droit ; le pas pair (2, 4, 6...) est retardé. Convention LM-1 / MPC [S] https://www.attackmagazine.com/technique/passing-notes/daw-drum-machine-swing/
- 66,7 % = ternaire exact. En jazz, rapports de 1:1 à 3:1, plus larges aux tempos lents [S] https://en.wikipedia.org/wiki/Swing_(jazz_performance_style)
- Repères publiés : UK garage 58-62 %, amapiano 54-58 % [S] thesonicsecrets (voir `rythmes-du-monde.md`).

```js
const sixteenth = 15 / bpm;
const offset = step % 2 ? (swing - 0.5) * 2 * sixteenth : 0;
play(nextTime + offset);
nextTime += sixteenth;
```

`swing` entre 0.5 et 0.75. Le retard ne s'accumule pas car `nextTime` reste droit.

## Vélocité, accents, ghost notes

- Ghost note : coup très faible, surtout à la caisse claire, entre les temps accentués [S] https://en.wikipedia.org/wiki/Ghost_note
- Niveaux proposés [A] : 0 vide, 1 ghost (gain 0,25), 2 normal (0,7), 3 accent (1,0). Un appui cycle vide -> normal -> accent -> ghost -> vide, avec taille ou opacité distinctes.
- La vélocité doit aussi agir sur le timbre [A] : filtre plus ouvert et decay plus long quand elle monte.
- Humanisation [A] : ±5 % de gain, ±3 ms de décalage, jamais sur le kick du temps 1.

Format compact pour les presets [A] : `X` accent, `x` normal, `o` ghost, `.` vide.

```js
const LEVEL = {'.': 0, o: 0.25, x: 0.7, X: 1};
const parse = s => [...s.replace(/[\s|]/g, '')].map(c => LEVEL[c]);
```

Migration : lire les anciennes grilles booléennes avec `true -> 0.7`.

## Mesures ternaires et longueurs

Faire porter à chaque pattern `{steps, stepsPerBeat}` au lieu de `STEPS = 16` [A] :

| Mesure | steps | stepsPerBeat | Durée d'un pas |
|---|---|---|---|
| 4/4 binaire | 16 | 4 | 60 / bpm / 4 |
| 12/8 ou 4/4 ternaire | 12 | 3 | 60 / bpm / 3 |
| 3/4 (valse) | 12 | 4 | 60 / bpm / 4 |
| 7/8 (2+2+3) | 14 | 4 | 60 / bpm / 4 |
| 5/4 | 20 | 4 | 60 / bpm / 4 |

Sur écran étroit : 12 cases en groupes de 3 ; au-delà de 16, deux lignes.

## Polyrythmes et polymétrie [A]

- Polymétrie : chaque piste a sa longueur et boucle avec `globalStep % track.length` (ex. cloche 12 contre kick 16).
- Polyrythme 3:2 ou 4:3 : répartir n coups sur la durée de la mesure, `t = barStart + i * barDuration / n`.
- Euclidien : `(i * k) % n < k` répartit k coups sur n pas (tresillo E(3,8), cinquillo E(5,8), à une rotation près).

## Autres fonctions de séquenceur [A]

Mute/solo par piste ; probabilité par pas ; ratchet (pas subdivisé en 2 ou 3, pour le trap) ; micro-décalage par piste (snare en retard de 10 ms = « laid back »).
