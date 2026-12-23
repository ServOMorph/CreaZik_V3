# Tri proposé des fichiers non commités (2026-12-24)

Rien n'est appliqué : aucun fichier déplacé, ignoré, versionné ou supprimé.

## Modifications antérieures à cette nuit
| Fichiers | Constat | Proposition |
|---|---|---|
| `MODELES_LLM/lancer_modele.py`, `MODELES_LLM/registre_campagne.py`, `OUTILS/run_textes/run_textes.py`, `webradio/ace_worker.py`, `webradio/compress_audio.py`, `webradio/user_songs.py` | Une ligne chacun : chemin de ffmpeg passé de `C:\...\Documents` à `D:\ServOMorph\ffmpeg` | Versionner en un commit |
| `TEXTES/artistes/funky-yogi/textes/miracle.md`, `truc.md` | Texte complété, statut repassé de `RELU` à `A_RELIRE` | Versionner après ta relecture |

## Fichiers non suivis
| Fichiers | Taille | Proposition |
|---|---|---|
| `DOCUMENTATION/apprentissage/radio_db_avant_remise_a_zero_2026-10-15.db` | 1,7 Mo | Ignorer (`.gitignore`), garder sur disque |
| `TEXTES/Marie-1.md` | petit | Versionner si la personne est d'accord, sinon déplacer dans `TEXTES/usage_prive/` |
| `TEXTES/artistes/Marie/` (instrus MP3) | 14 Mo au total dans le dossier | Ignorer les MP3 |
| `_archive_docs/` (5 fichiers) | 40 Ko | Ignorer |
| `ad.png` | 8 Ko | À identifier par toi |
| `liste_musiques_queue.md` | petit (début vide) | Versionner si tu t'en sers, sinon déplacer dans `_archive_docs/` |
| `webradio/jingles/annonces/` (annonces diffusées) | 3,4 Mo | Ignorer |
| `webradio/tests_ace/clip_atelier_invariable/` : `outputs/`, `refs/`, journaux `gen_*.log` | 727 Mo + 28 Mo | Ignorer |
| `webradio/tests_ace/clip_atelier_invariable/paroles.md` | petit | Versionner |

## Fichiers créés cette nuit (commités en local avec ton accord)
`roadmap_dynamique.md`, `_docs/archives/roadmap_dynamique_fait.md`, `_docs/tri_non_commites.md`,
`_docs/descriptions_playlists.md`, `TEXTES/tools/test_check_lyrics.py`, `webradio/tests/test_ace_worker_request.py`,
`webradio/tests/test_cover_batch.py`, `webradio/tests/test_public_votes.py`.

Modifiés cette nuit : `webradio/radio_engine.py`, `webradio/tests/test_radio_engine.py`,
`webradio/tools/cover_batch.py`, `TEXTES/tools/check_lyrics.py`.
