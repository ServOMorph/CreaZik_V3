# Effets

Tous les effets ci-dessous (sauf bitcrusher avec réduction d'échantillonnage) utilisent des noeuds natifs : compatibles avec la CSP, sans dépendance. Réglages [A].

## Architecture [A]

```
voix -> piste (gain -> filtre -> pan) -+-> masterIn -> insert master -> compresseur -> sortie
                                       +-> send reverb -> Convolver -> masterIn
                                       +-> send delay  -> Delay     -> masterIn
```

Un seul exemplaire de chaque effet coûteux, partagé par des départs (`GainNode` par piste). Créer le graphe une fois, ne créer par frappe que sources et enveloppes.

## Reverb avec IR générée

`ConvolverNode.buffer` : mono, stéréo ou 4 canaux ; `normalize` vaut `true` par défaut (le régler avant `buffer`) [S] https://developer.mozilla.org/en-US/docs/Web/API/ConvolverNode ; https://www.w3.org/TR/webaudio-1.1/

```js
function impulse(ctx, seconds = 1.2, decay = 3) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  return ir;
}
```

Passe-haut 300 Hz avant le convolver pour ne pas noyer le kick.

## Delay synchronisé

```js
const delay = ctx.createDelay(2), fb = ctx.createGain(), tone = ctx.createBiquadFilter();
delay.delayTime.value = 45 / bpm;
fb.gain.value = 0.35;
tone.type = 'lowpass';
tone.frequency.value = 3000;
send.connect(delay);
delay.connect(tone).connect(fb).connect(delay);
tone.connect(masterIn);
```

`45 / bpm` = croche pointée. Recalculer au changement de tempo avec `setTargetAtTime`. Feedback < 1.

## Distorsion

`curve` (Float32Array) et `oversample` `none | 2x | 4x` [S] https://developer.mozilla.org/en-US/docs/Web/API/WaveShaperNode

```js
function softClip(amount) {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = i / (curve.length - 1) * 2 - 1;
    curve[i] = Math.tanh(amount * x) / Math.tanh(amount);
  }
  return curve;
}
```

## Filtres

`BiquadFilterNode` (lowpass, highpass, bandpass, notch, peaking, shelves). Effet DJ : un curseur unique, à gauche passe-bas 20 kHz -> 200 Hz, à droite passe-haut 20 Hz -> 4 kHz, rampes exponentielles.

## Chorus, flanger, phaser

| Effet | Montage | Réglage |
|---|---|---|
| Chorus | delay modulé par LFO, mix 50 % | 20 ms ± 3 ms, 0,8 Hz |
| Flanger | idem avec feedback | 3 ms ± 2 ms, 0,25 Hz, fb 0,5 |
| Phaser | 4 filtres `allpass` en série, LFO sur `frequency` | 1000 ± 600 Hz, 0,4 Hz |

LFO : `OscillatorNode -> GainNode (profondeur) -> AudioParam`. Un flanger à feedback est borné par le minimum d'un quantum (~2,9 ms à 44,1 kHz) pour un delay en boucle (voir `synthese-basse-et-melodie.md`).

## Bitcrusher

Réduction de bits seule : WaveShaper avec courbe en escalier (`Math.round(x * L) / L`, grande table, `oversample = 'none'`). Réduction d'échantillonnage : AudioWorklet dans un fichier servi (HTTPS requis). Le `ScriptProcessorNode` des vieux tutoriels est obsolète [S] https://noisehack.com/custom-audio-effects-javascript-web-audio-api/

## Sidechain

Pas d'entrée sidechain native. Puisque le séquenceur connaît les kicks, automatiser le gain de la basse et des nappes :

```js
function duck(param, t, depth = 0.3, release = 0.2) {
  param.cancelScheduledValues(t);
  param.setValueAtTime(1, t);
  param.linearRampToValueAtTime(depth, t + 0.005);
  param.linearRampToValueAtTime(1, t + release);
}
```

Appliquer à un `GainNode` dédié (pas au volume utilisateur).

## Coût sur mobile [A]

Aucune mesure disponible. Ordre probable : convolver (croît avec la durée d'IR) > waveshaper `4x` > nombre d'oscillateurs par frappe > biquads > gains. Limites prudentes : IR <= 1,5 s, un convolver, voix métalliques pré-rendues. Mesurer sur l'appareil cible.
