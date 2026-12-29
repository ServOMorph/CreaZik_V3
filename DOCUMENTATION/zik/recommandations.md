# Recommandations pour Zik

Avis de l'auteur. Effort qualitatif : faible, moyen, fort. À proposer à l'utilisateur, pas à réaliser d'office.

## Priorité 1 : le son existant

| # | Évolution | Effort | Référence |
|---|---|---|---|
| 1 | Adoucir le compresseur, réduire le gain d'entrée | faible | mixage.md |
| 2 | Attaque de 1 ms, choke du hi-hat, départ aléatoire du bruit | faible | synthese-percussions.md |
| 3 | Kick et basse audibles sur haut-parleur (harmoniques) | faible | mixage.md |
| 4 | Passe-bande sur hi-hat et cymbale | faible | synthese-percussions.md |

## Priorité 2 : le groove

| # | Évolution | Effort | Référence |
|---|---|---|---|
| 5 | Swing par morceau | faible | sequenceur-et-groove.md |
| 6 | Vélocité à 3 niveaux (accent, normal, ghost), avec migration des sauvegardes | moyen | idem |
| 7 | Voix clap, rim, shaker, cowbell, tom/conga, avec ajout de pistes à la demande pour garder l'écran lisible | moyen | synthese-percussions.md |
| 8 | Presets enrichis après les points 5 à 7 | faible | rythmes-du-monde.md |

## Priorité 3 : le morceau

| # | Évolution | Effort | Référence |
|---|---|---|---|
| 9 | Export / import JSON des patterns et playlists | faible | ios-export-midi.md |
| 10 | Mute/solo, fills automatiques, répétitions par bloc | moyen | structure-de-morceau.md |
| 11 | Longueur variable (12 pas ternaires) | moyen | sequenceur-et-groove.md |
| 12 | Export WAV et partage | moyen | ios-export-midi.md |
| 13 | Départs reverb et delay, filtre DJ | moyen | effets.md |

## Priorité 4 : extensions

| # | Évolution | Effort |
|---|---|---|
| 14 | Piste de basse sur gamme verrouillée | fort |
| 15 | Kits de samples CC0 auto-hébergés (avec `server.py`) | moyen à fort |
| 16 | Instruments mélodiques (FM, Karplus-Strong) | fort |
| 17 | Export MIDI | faible |

## Dette à traiter avant les points 6, 7 et 12

`zik.js` fait 783 lignes dans une seule fonction. Séparer voix (`voice(ctx, dest, t, params)`), séquenceur, données (presets) et interface. Chaque nouveau fichier doit être ajouté à `STATIC_FILES` dans `server.py` et versionné (`?v=`).

## À ne pas faire

- Introduire Tone.js, Faust, WAM ou FluidSynth pour les besoins actuels.
- Assouplir la CSP (`blob:`, `wasm-unsafe-eval`, CDN) sans besoin démontré : elle couvre toute la webradio.
- Copier des samples de licence non établie.

## Contrôles sur iPhone réel à prévoir

Mode silencieux, reprise après appel ou verrouillage, `isSecureContext`, rendu sur haut-parleur, coût CPU des effets, partage d'un WAV.
