# Basse et instruments mélodiques

## Notes

`freq = 440 * 2 ** ((midi - 69) / 12)`. Gammes utiles (demi-tons) [A] : mineure pentatonique `0 3 5 7 10`, majeure pentatonique `0 2 4 7 9`, dorien `0 2 3 5 7 9 10`, hijaz `0 1 4 5 7 8 10`. Proposer une gamme verrouillée évite les fausses notes au doigt.

## Soustractive [A]

| Son | Oscillateurs | Filtre passe-bas | Enveloppe (A / D / S / R) |
|---|---|---|---|
| Basse ronde | sinus + triangle | 600 Hz | 5 ms / 0,2 / 0,6 / 80 ms |
| Basse acid | dent de scie | Q 12, 200 -> 2000 -> 300 Hz en 0,2 s | 3 ms / 0,2 / 0,3 / 50 ms |
| Lead | 2 dents de scie désaccordées de ±7 cents | 3 kHz | 10 ms / 0,1 / 0,7 / 150 ms |
| Pad | 3 dents de scie ±10 cents | 1,2 kHz | 0,4 / 0,3 / 0,8 / 1 s |
| Orgue | `createPeriodicWave` harmoniques 1, 2, 3, 4, 6, 8 | aucun | 5 ms / - / 1 / 30 ms |

```js
function bass(ctx, dest, t, freq, dur, accent) {
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.value = freq;
  f.type = 'lowpass';
  f.Q.value = 8;
  f.frequency.setValueAtTime(accent ? 2500 : 1200, t);
  f.frequency.exponentialRampToValueAtTime(250, t + 0.18);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(accent ? 0.5 : 0.35, t + 0.005);
  g.gain.setTargetAtTime(0.0001, t + dur, 0.02);
  o.connect(f).connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.15);
}
```

`createPeriodicWave(real, imag)` : index 0 = composante continue, index n = harmonique n ; normalisé par défaut [S] https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/createPeriodicWave

## FM

Valeurs d'exemple de Chowning reproduites dans un support de cours (lu via résumé de recherche, article de 1973 non contrôlé) [S] https://courses.cs.washington.edu/courses/cse466/10wi/pdfs/FMSynthesisExamples.pdf :

| Son | Porteuse | Modulante | Indice max | Durée |
|---|---|---|---|---|
| Cloche | 200 Hz | 280 Hz (5:7) | 10 | 15 s |
| Tambour de bois | 80 Hz | 55 Hz | 25 | 0,2 s |

Un rapport non entier donne un spectre inharmonique (percussions, cloches) ; l'indice qui décroît assombrit le son. Nombre de bandes latérales audibles ~ indice + 1.

```js
function fm(ctx, dest, t, fc, ratio, index, dur, peak) {
  const car = ctx.createOscillator(), mod = ctx.createOscillator();
  const depth = ctx.createGain(), amp = ctx.createGain();
  car.frequency.value = fc;
  mod.frequency.value = fc * ratio;
  depth.gain.setValueAtTime(index * fc * ratio, t);
  depth.gain.exponentialRampToValueAtTime(1, t + dur);
  mod.connect(depth).connect(car.frequency);
  amp.gain.setValueAtTime(peak, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  car.connect(amp).connect(dest);
  mod.start(t); car.start(t);
  mod.stop(t + dur); car.stop(t + dur);
}
```

Presets de départ [A] : piano électrique (ratio 1, indice 2), marimba (ratio 4, indice 1,5, 0,4 s), kalimba (ratio 5,4, indice 1, 0,6 s), basse FM (ratio 1, indice 4, 0,3 s).

## Karplus-Strong (cordes pincées)

Principe [S] https://en.wikipedia.org/wiki/Karplus%E2%80%93Strong_string_synthesis : salve de bruit de L échantillons, ligne à retard de même longueur, filtre (moyenne de deux échantillons, gain < 1) dans la boucle ; `D = Fs / F0`.

Piège [S] https://www.w3.org/TR/webaudio-1.1/ : un `DelayNode` dans une boucle est borné à au moins un quantum de rendu (128 échantillons), soit F0 max ~344 Hz à 44,1 kHz. Ne pas le construire avec des noeuds natifs : calculer le buffer en JS (aucune contrainte CSP, mettre en cache par note) [A].

```js
function pluck(ctx, freq, seconds = 1.5, damp = 0.996) {
  const sr = ctx.sampleRate, n = Math.round(sr / freq);
  const out = ctx.createBuffer(1, Math.ceil(sr * seconds), sr);
  const d = out.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    d[i] = i < n ? Math.random() * 2 - 1 : damp * 0.5 * (d[i - n] + d[i - n + 1]);
  }
  return out;
}
```

La longueur entière désaccorde les notes aiguës [A] ; corriger avec `playbackRate = freq * (n + 0.5) / sr`.

## Intégration au séquenceur [A]

Une piste mélodique stocke `null` ou `{note, len, vel}` par pas. Interface mobile : une piste de basse avec 5 degrés d'une gamme (5 lignes x 16 pas) plutôt qu'un piano roll.
