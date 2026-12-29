# Bibliothèques, plugins et samples

Informations lues le 2026-12-29 via pages résumées automatiquement. Aucun paquet téléchargé ni testé ; **la compatibilité iOS Safari n'est testée pour aucun**. Poids = taille npm décompressée (et non le poids chargé par le navigateur) sauf mention.

## Verdict global [A]

Zik n'a besoin d'aucune bibliothèque pour ses évolutions prévues : l'API native couvre synthèse, effets, séquenceur et export. Ajouter des samples CC0 auto-hébergés est l'apport externe le plus rentable si le réalisme devient un objectif.

## Plugins VST / AU

Ne fonctionnent pas dans un navigateur : ce sont des binaires compilés par système (SDK VST en C++, installations séparées Windows / macOS / Linux) [S] https://en.wikipedia.org/wiki/Virtual_Studio_Technology . La page ne parle pas des navigateurs : la conclusion est une déduction, confirmée par l'existence de WAM, présenté comme « les VST du web ». AU : non vérifié par une page lue, même raisonnement.

## Bibliothèques

| Nom | Licence | Poids / version | CSP actuelle | État | Verdict |
|---|---|---|---|---|---|
| Tone.js | MIT (LICENSE.md lu) | 5,4 Mo, v15.1.22 ; 2 dépendances | Partielle : ticker et worklets chargés par `blob:` | actif (nombreux commits ; date non lue) | Pas maintenant |
| smplr | MIT (code) | 1,27 Mo, v1.3.0 | Samples par défaut externes : bloqués | non vérifié | Code possible si samples auto-hébergés ; licences des samples à contrôler un par un |
| WebAudioFont | **GPL-3.0** | non lu | Données chargées en externe par défaut | non vérifié | Éviter (copyleft) |
| webaudio-tinysynth | Apache-2.0 | un fichier, sans dépendance ; poids non lu | compatible a priori (non vérifié) | non vérifié | Option pour un synthé General MIDI sans samples |
| ZzFX | MIT | < 1 ko annoncé | compatible a priori (non vérifié) | non vérifié | Utile pour des bruitages |
| tuna (tunajs) | MIT sur npm ; section licence vide sur GitHub | 4,6 Mo, v1.1.3 | non vérifié | non vérifié | Éviter : les effets natifs suffisent |
| Pizzicato | MIT | non lu | non vérifié | **mainteneur recherché, « à considérer comme déprécié »** | Éviter |
| howler.js | MIT | 7 ko gzip annoncé | compatible a priori | non vérifié | Inutile (lecture de fichiers seulement) |
| SpessaSynth | Apache-2.0 (+ un fichier BSD-2) | v4.4.0 mise en avant | non vérifié | actif a priori | Éviter : Safari absent de la liste des navigateurs pris en charge |
| js-synthesizer (FluidSynth WASM) | BSD-3 ; libfluidsynth **LGPL-2.1** | non lu | **bloqué (WASM)** | non vérifié | Éviter |
| Faust / faustwasm | faustwasm **LGPL-2.1+** ; code généré non couvert par la licence du compilateur, dépend des sources | non lu | **bloqué (WASM)** | non vérifié | Éviter pour l'instant ; HTTPS requis |
| Web Audio Modules 2 | `@webaudiomodules/api` MIT, `2.0.0-alpha.6` ; chaque plugin a sa licence | non lu | plugins distants bloqués ; beaucoup en WASM | alpha sur npm | Éviter |
| @tonejs/midi | MIT | non lu | compatible a priori | date non lue | Option pour importer / exporter du MIDI |

Sources : https://github.com/Tonejs/Tone.js ; https://raw.githubusercontent.com/Tonejs/Tone.js/dev/LICENSE.md ; https://registry.npmjs.org/tone/latest ; https://raw.githubusercontent.com/Tonejs/Tone.js/dev/Tone/core/clock/Ticker.ts ; https://raw.githubusercontent.com/Tonejs/Tone.js/dev/Tone/core/worklet/ToneAudioWorklet.ts ; https://github.com/danigb/smplr ; https://registry.npmjs.org/smplr/latest ; https://github.com/surikov/webaudiofont ; https://raw.githubusercontent.com/surikov/webaudiofont/master/LICENSE.md ; https://github.com/g200kg/webaudio-tinysynth ; https://github.com/KilledByAPixel/ZzFX ; https://github.com/Theodeus/tuna ; https://registry.npmjs.org/tunajs/latest ; https://github.com/alemangui/pizzicato ; https://github.com/goldfire/howler.js ; https://github.com/spessasus/SpessaSynth ; https://github.com/jet2jet/js-synthesizer ; https://github.com/grame-cncm/faustwasm ; https://raw.githubusercontent.com/grame-cncm/faustwasm/master/COPYING.txt ; https://faustdoc.grame.fr/manual/faq/ ; https://www.webaudiomodules.com/docs/intro/ ; https://registry.npmjs.org/@webaudiomodules/api/latest ; https://github.com/Tonejs/Midi

Note Tone.js : le repli du ticker sur `setTimeout` ne couvre que les erreurs synchrones ; le comportement exact sous cette CSP n'est pas vérifié. Les effets à worklet (chargés par `blob:`) échoueraient [A].

## Samples

| Banque | Licence annoncée | Contenu / poids | Verdict |
|---|---|---|---|
| VCSL (Versilian) https://github.com/sgossner/VCSL | CC0 | percussions et instruments ; 20-75 Mo WAV par instrument | À utiliser (percussions du monde), après conversion et sélection |
| Virtuosity Drums https://github.com/sfzinstruments/virtuosity_drums | CC0-1.0 | batterie acoustique ; poids non lu | Bon candidat |
| Samples Sonic Pi https://raw.githubusercontent.com/sonic-pi-net/sonic-pi/dev/etc/samples/README.md | CC0 (Freesound et dons) | petits one-shots : kicks, snares, toms, cymbales, cowbell | **Premier choix** pour démarrer |
| Meadowlark factory library https://github.com/BillyDM/meadowlark-factory-library | CC0-1.0 | seuls des kicks visibles | Appoint |
| danigb/samples https://github.com/danigb/samples | par dossier : CC0, domaine public, CC BY 3.0 ; `drum-machines/` non précisée | ogg + mp3 | Dossiers CC0 uniquement |
| smpldsnds https://github.com/smpldsnds | par dépôt : CC0, GPLv2+ (hydrogen), GPLv3 (supersaw), inconnue (mellotron), « public domain » sans texte (drum-machines) | | Au cas par cas |
| oramics/sampled https://github.com/oramics/sampled | une licence par instrument, non lue | | Non vérifié |
| Karoryfer https://sfzinstruments.github.io/drums | CC0 annoncé (résumé de recherche) | plusieurs Go | Trop lourd |

Prudence [A] : les banques « TR-808 » ou d'autres machines circulant sur le web ont souvent un statut juridique flou, même étiquetées domaine public.

## Intégrer des samples [A]

1. Copier les fichiers choisis dans un dossier de `webradio/`, avec un `LICENCES.md` (URL, auteur, licence, date).
2. Ajouter le motif à `STATIC_PATTERNS` de `server.py` et un cache HTTP pour ce dossier.
3. Format MP3 ou AAC (Ogg sur iOS : non vérifié) ; one-shots mono ; budget indicatif < 500 ko.
4. `fetch` -> `decodeAudioData` -> `AudioBufferSourceNode` ; hauteur via `playbackRate`, durée et timbre via enveloppe et filtre ; garder la synthèse en repli.
