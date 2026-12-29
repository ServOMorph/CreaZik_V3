# Mixage

## Le compresseur actuel

Valeurs par défaut de `DynamicsCompressorNode` : threshold -24 dB, knee 30, ratio 12, attack 3 ms, release 250 ms [S, spec citée] https://developer.mozilla.org/en-US/docs/Web/API/DynamicsCompressorNode

La spécification applique un **gain de compensation automatique** (dépend de threshold, knee, ratio) et un pré-retard fixe de **6 ms** [S] https://www.w3.org/TR/webaudio-1.1/

Conséquences [A] : pompage sur le kick, volumes de piste peu lisibles, latence ajoutée. L'utiliser en simple protection :

```js
const comp = ctx.createDynamicsCompressor();
comp.threshold.value = -10;
comp.knee.value = 6;
comp.ratio.value = 4;
comp.attack.value = 0.005;
comp.release.value = 0.12;
```

Le gain automatique reste actif : ajuster un `GainNode` de sortie à l'oreille. Ce n'est pas un limiteur « brickwall » ; une garantie anti-saturation demande un écrêtage doux final (WaveShaper `tanh`) ou un AudioWorklet.

## Gain staging [A]

- `gain = 10 ** (dB / 20)` ; -6 dB ~ 0,5 ; -12 dB ~ 0,25.
- Crête du mix avant compresseur visée vers -6 dBFS : gain d'entrée master ~0,5.
- Curseur de volume : courbe `v * v` plutôt que linéaire.
- Mesure : `AnalyserNode.getFloatTimeDomainData` pour afficher la crête.

## Niveaux, panoramique, filtrage de départ [A]

| Piste | Niveau relatif | Pan | Passe-haut | Zone utile |
|---|---|---|---|---|
| Kick | 0 dB | centre | 30 Hz | 50-100 Hz corps, 2-4 kHz attaque |
| Snare / clap | -3 dB | centre | 100 Hz | 200 Hz corps, 3-6 kHz claquant |
| Basse | -4 dB | centre | 35 Hz | 80-250 Hz + harmoniques |
| Toms / congas | -8 dB | ±0,3 | 70 Hz | |
| Hi-hat | -12 dB | +0,2 | 500 Hz | 8-12 kHz |
| Cymbale | -12 dB | -0,2 | 300 Hz | |
| Shaker / cowbell | -12 à -15 dB | ±0,4 | 300 Hz | |

Repères EQ publiés (résumés de recherche) [S] : kick à partir d'environ 40 Hz et coupe en cloche vers 400-450 Hz s'il est brouillon ; snare « boîte » à réduire vers 300-600 Hz. https://www.izotope.com/en/learn/how-to-eq-drums.html ; https://www.sonarworks.com/soundid-reference/blog/learn/drum-eq-tips/ . Aucune page lue n'a confirmé de valeurs de compression ou de headroom.

Panoramique : `ctx.createStereoPanner()` par piste. Sur le haut-parleur d'un téléphone, la stéréo est faible ou nulle : le mix doit fonctionner en mono.

## Haut-parleur de téléphone

- Les graves sous ~200 Hz sont fortement atténués ; chiffres variables selon la source et l'appareil [S, blogs] https://blog.landr.com/make-bass-audible-phone-speakers ; https://www.soundonsound.com/techniques/mixing-mobile
- Le cerveau reconstitue la fondamentale absente à partir des harmoniques [S] même source LANDR.
- Actions [A] : triangle ou légère saturation sur kick et basse ; clic d'attaque sur le kick ; ne pas descendre la basse sous ~55 Hz sans harmoniques ; tester au casque et sur l'iPhone. Le réglage de kick « Grave » (45 Hz) avec timbre « Rond » doit être quasi inaudible sur le haut-parleur.
