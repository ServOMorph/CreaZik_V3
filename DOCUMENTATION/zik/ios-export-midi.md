# iOS Safari, sauvegarde, export, MIDI

## Déverrouillage et mode silencieux

- Créer ou reprendre l'`AudioContext` dans un geste utilisateur [S] https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices . Ne pas mettre de `await` avant `resume()`.
- Retours de développeurs non contrôlés : `touchend` et `click` comptent, pas `pointerdown` [S faible] https://github.com/j4nric/skat-roguelite/pull/73 . Zik joue sur `click` ; l'ouverture par appui long ne doit pas être le premier geste sonore.
- Le bouton silencieux coupe Web Audio en session « ambient » ; `navigator.audioSession.type = 'playback'` corrige [S] https://bugs.webkit.org/show_bug.cgi?id=237322 . Disponible à partir de Safari 16.4 [S] https://caniuse.com/mdn-api_navigator_audiosession (la page WebKit dit iOS 17). Zik le fait déjà.
- Repli pour anciens iOS : `<audio>` silencieux en boucle (`webradio/silence.wav` existe ; inconvénient : contrôles sur l'écran verrouillé).

## États et arrière-plan

- `state` : `running`, `suspended`, `interrupted`, `closed`. iOS passe à `interrupted` quand on quitte la page ou éteint l'écran [S] https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state
- Zik arrête la lecture quand la page est masquée. La lecture écran verrouillé avec Web Audio n'est pas fiable (non vérifié) ; la piste robuste est d'exporter un WAV et de le jouer dans `<audio>` (demande `media-src 'self' blob:`).

```js
ctx.onstatechange = () => { if (ctx.state !== 'running' && timer) stop(); };
```

## Latence

`latencyHint: 'interactive'` est la valeur par défaut ; lire `baseLatency` pour la valeur réelle [S] https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext . `outputLatency` : disponibilité récente [S] https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency . Utile pour recaler la tête de lecture visuelle (casque Bluetooth). Le compresseur ajoute 6 ms.

## Sauvegarde

- Safari supprime le stockage écrit par script après 7 jours d'utilisation de Safari sans interaction avec le site (lu via résumé) [S] https://webkit.org/?p=14403 , https://www.simoahava.com/privacy/first-party-cookies-webkit-revisited/ . Exemption des applications ajoutées à l'écran d'accueil : non vérifiée.
- Recommandé [A] : export / import JSON (fichier), ou enregistrement côté serveur sur le compte utilisateur ; ajouter `version` au format.
- Partage par lien [A] : grille encodée dans le fragment d'URL, à valider strictement à la lecture.

## Export audio

`new OfflineAudioContext(canaux, longueurEnEchantillons, frequence)` puis `startRendering()` rend le graphe plus vite que le temps réel [S] https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext

Prérequis [A] : voix sous la forme `voice(ctx, destination, time, params)` et construction du graphe réutilisable ; programmer tous les pas d'un coup ; ajouter 3 s de queue.

```js
function wav(buffer) {
  const ch = buffer.numberOfChannels, n = buffer.length, sr = buffer.sampleRate;
  const v = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true);
  v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const data = Array.from({length: ch}, (_, c) => buffer.getChannelData(c));
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2) {
    v.setInt16(o, Math.max(-1, Math.min(1, data[c][i])) * 32767, true);
  }
  return new Blob([v], {type: 'audio/wav'});
}
```

Remise du fichier : `navigator.canShare({files: [file]})` puis `navigator.share` dans un geste [S] https://web.dev/articles/web-share ; acceptation du WAV par iOS non vérifiée. Repli : lien `<a download>`. Le rendu étant asynchrone, préparer le fichier puis afficher un bouton « Partager ».

## MIDI

- Web MIDI non pris en charge par Safari, macOS et iOS [S] https://caniuse.com/midi (extension tierce sur macOS uniquement).
- Possible : export d'un fichier `.mid` (écriture maison ou `@tonejs/midi`).
- Numéros General MIDI, canal 10 (non vérifiés par une page lue) : kick 36, snare 38, clap 39, hat fermé 42, hat ouvert 46, crash 49, ride 51, cowbell 56, conga 62-64, claves 75.
