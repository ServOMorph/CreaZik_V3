# État du code et contraintes techniques

Lecture de `webradio/zik.js` (v=19), `zik.html`, `server.py` au 2026-12-29. Relire le code avant d'agir.

## Architecture actuelle

- 4 voix : `snare`, `kick`, `hihat`, `cymbal`, chacune avec 3 réglages à 3 crans (`pitch`, `length`, `tone`).
- Graphe : voix -> gain de piste (`buses[name]`, volume 0-100 %) -> `DynamicsCompressor` (réglages par défaut) -> sortie.
- Grille : 16 pas booléens par piste. Durée d'un pas : `15 / bpm` secondes (double croche).
- Séquenceur : `setInterval` 25 ms, horizon 100 ms.
- Playlist : blocs `{label, grid}` ; intro, rythme x2, variation, rythme x2, fin ; un bloc = une mesure ; tempo unique.
- Stockage : `localStorage` (`zik.patterns`, `zik.playlist`).
- Déjà en place : `navigator.audioSession.type = 'playback'`, `resume()` si l'état n'est pas `running`, arrêt quand la page est masquée.

## CSP (`server.py`)

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
media-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none';
base-uri 'none'; form-action 'self'
```

| Besoin | Effet | Fiabilité |
|---|---|---|
| Script ou bibliothèque depuis un CDN | Bloqué. Héberger le fichier dans `webradio/` | déduit de la politique |
| `fetch` de samples ou d'IR externes | Bloqué (`connect-src 'self'`) | déduit |
| WebAssembly | Bloqué : `'wasm-unsafe-eval'` absent de `script-src` | [S] MDN |
| `AudioWorklet.addModule('/fichier.js')` même origine | Autorisé par `script-src 'self'` | [A] |
| Worker ou worklet depuis une URL `blob:` | Bloqué : `blob:` absent (`worker-src` retombe sur `script-src`) | [A] + [S] partiel |
| `<audio src="blob:...">` (préécoute d'un export) | Bloqué par `media-src 'self'` | [A] |
| `eval`, `new Function` | Bloqué | [S] MDN |

Source : https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src

## Contexte sécurisé

`AudioWorklet` n'existe qu'en contexte sécurisé (HTTPS, ou localhost) [S] https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet. Le README du projet indique une écoute sur `127.0.0.1` derrière un tunnel : le HTTPS côté téléphone dépend du tunnel (non vérifié). Tester `window.isSecureContext` sur l'iPhone.

## Serveur : liste blanche

- Seuls les chemins de `STATIC_FILES` et `STATIC_PATTERNS` sont servis. Tout nouveau fichier (module JS, worklet, sample, IR, bibliothèque) exige une entrée dans `server.py`. Seuls les scripts sous `/plugins/*.js` ont déjà un motif.
- Les motifs audio existants ne couvrent que les dossiers de playlists et jingles : un dossier de samples Zik demande un nouveau motif.
- `Cache-Control: no-store` sur toutes les réponses : des samples seraient retéléchargés à chaque visite. Prévoir un en-tête de cache pour eux.

## Points à corriger repérés à la lecture [A]

1. Le compresseur par défaut (seuil -24 dB, ratio 12, knee 30) écrase fortement le mix et applique un gain de compensation automatique (voir `mixage.md`).
2. Les voix somment au-dessus de 1.0 (kick : sinus 1 + triangle 0,3 + clic jusqu'à 0,6).
3. Aucune attaque dans `envelope()` : clic possible, surtout sur la basse fréquence.
4. Hi-hat ouvert non coupé par le hi-hat fermé (pas de choke).
5. Pas de vélocité, de swing, ni de longueur de mesure variable.
6. `audio()` et les voix utilisent des globales (`ctx`, `buses`, `noise`) : à paramétrer avant tout export hors ligne.
7. Aléatoire du bruit : un seul buffer de 1 s, rejoué depuis le début à chaque frappe ; un décalage aléatoire (`source.start(t, Math.random() * 0.5)` avec `loop = true`) réduit l'effet répétitif.
