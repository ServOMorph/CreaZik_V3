# Signals — CreaZik_V3   (MAJ 2027-01-01, fin de session)

## Actions ouvertes
- [P1|ouvert] Contrôles iPhone de Zik (n°62 à 70 : socle, sons, librairie, mixeur, groupes, groove, mixage) ; les n°71 (morceaux IA puis export WAV) sont validés
  - fait quand: `webradio/tests_manuels.md` vidé, défauts corrigés ou consignés
  - réf: `webradio/tests_manuels.md`, `webradio/zik.html`
- [P2|ouvert] Enregistrer dans le dépôt Roberto le renommage de l'application en « CreaZik » (`PASSERELLE\routes.json`, non commité)
  - fait quand: commit fait dans Roberto ou changement annulé
  - réf: `D:\ServOMorph\Roberto\PASSERELLE\routes.json`
- [P2|ouvert] Complément OrguIA installé (`7a2fc9c`), serveur redémarré le 2026-12-29 : confirmer la suite complète et la relance des annonces, puis retirer
  - fait quand: suite `webradio/tests` complète passée et service `annonces` relancé constatés
  - réf: `D:\ServOMorph\Ateliers\revues_1226\creazik_complement.patch`, `D:\ServOMorph\Ateliers\revues_1226\creazik_contre_relecture.md`
- [P1|ouvert] Verrou des Tests et dossiers par texte source (`7e2fb23`) : serveur redémarré depuis, affichage des dossiers à constater
  - fait quand: serveur redémarré avec accord, dossiers « Funky Yogi · <texte> » visibles
  - réf: `webradio/server.py`, `webradio/storage.py`
- [P1|ouvert] Faire les contrôles iPhone des corrections du 26 (coupure réseau, verrouillage, premier appui, cadenas, pochettes, appel, Gestion, jingles)
  - fait quand: `tests_manuels.md` n°29 à 36 faits et vidés
  - réf: `tests_manuels.md`, `D:\ServOMorph\Ateliers\revues_1226\creazik_corrections.md`
- [P1|ouvert] Contrôle de 2 minutes sur iPhone par la passerelle, puis carte admin « Catalogue » (phase 2, `cdb73ee`)
  - fait quand: `tests_manuels.md` n°26 et n°28 faits et vidés
  - réf: `tests_manuels.md`, `webradio/plugins/catalogue.js`
- [P1|ouvert] Lever la pause GPU et tester pour de vrai « Créer un morceau » : `webradio/gpu_pause.flag` est toujours présent (2026-12-23), fin de v9 non confirmée par la session LLM
  - fait quand: fin de v9 confirmée, `gpu_pause.flag` supprimé, un morceau d'auditeur réel généré et diffusé
  - réf: `file_agents.md` (section Pause GPU), `webradio/gpu.py`, `tests_manuels.md` n°21
- [P1|ouvert] Contrôles manuels de l'UI unique et des plugins, navigateur puis iPhone : profils anonyme / Olive / admin, plugins morceau et jingle texte, boutons ⏮⏭ et Précédent/Suivant, cartes admin, jingles urgents ; pub robot, radio via passerelle, annonce habillée
  - fait quand: les sections 1 à 4 et 18 à 27 de `tests_manuels.md` sont vidées par contrôles réels, défauts corrigés ou consignés
  - réf: `tests_manuels.md`, `webradio/listen.js`, `webradio/plugins/`, `webradio/profiles/`
- [P1|ouvert] Mettre en service la route passerelle `/creazik` (ajoutée par OrguIA, active après redémarrage de la passerelle, avec accord de l'utilisateur), puis contrôler la connexion admin avec le nouveau mot de passe et la première annonce réelle ; le mot de passe a été redéfini le 2026-12-22 (`tools/admin_password.py`)
  - fait quand: connexion admin réussie via la passerelle et une annonce entendue à l'antenne
  - réf: `webradio/server.py`, `webradio/annonce_api.py`, `webradio/REGLES_GENERATION_DEV.md` section 3.13
- [P1|ouvert] Trancher comment relire l'UI auditeur avec le son : une page d'artefact ne peut ni appeler la radio locale ni l'intégrer (option 1 : revue dans l'artefact et écoute sur `localhost:5000` ; option 2 : maquette jouant quelques morceaux téléversés, hors direct)
  - fait quand: l'utilisateur choisit une option et elle est appliquée ou écartée
  - réf: https://claude.ai/artifact/SCjtgCNBYAQhEMr56zaFuU, `revue_ui_user/revue_ui_user.html`
- [P2|ouvert] Contrôler que la playlist `blues-rock-guitare` passe dans la programmation normale (`test_loop` constaté à `false` le 2026-12-23)
  - fait quand: la playlist est entendue à l'antenne en programmation normale
  - réf: `tests_manuels.md` n°17, `webradio/radio_engine.py`
- [P1|ouvert] Juger les pochettes dans la section « Pochettes » (admin) et relancer le script de suivi : `webradio/tools/cover_review_watch.py` avait été lancé en arrière-plan pendant la nuit du 2026-10-15, la session a été interrompue depuis
  - fait quand: les pochettes sont validées ou abandonnées, le script est arrêté (`webradio/logs/stop_cover_review.request`), ComfyUI est arrêté avant une génération musicale
  - réf: `tests_manuels.md` n°16, `webradio/covers_review.py`, `webradio/tools/cover_review_watch.py`
- [P1|ouvert] Valider ou refuser les règles tirées des morceaux négatifs (voix anglaise 9 % de négatifs contre 62 % en français, captions à éviter, styles) et relire le diff de préférences recalculé (867 votes pris en compte avec l'archive, 395 différences) : `diff_preferences.py --appliquer` seulement après accord
  - fait quand: règles acceptées (reportées dans le skill `generation-morceaux` ou `regles_modeles.json`), refusées ou corrigées, et `preferences.json` existe ou la proposition est écartée
  - réf: `DOCUMENTATION/apprentissage/propositions/regles_negatifs_2026-10-15.md`, `DOCUMENTATION/apprentissage/propositions/diff_2026-10-15.txt`, `DOCUMENTATION/APPRENTISSAGE.md`
- [P1|ouvert] Écouter les 19 versions Funky Yogi (tests 47 à 65 : 10 textes en 3 styles, dont 3 textes avec chœurs base/v1/v2/v3) et voter ; juger les chœurs ; la première boucle d'apprentissage en dépend
  - fait quand: les 19 versions sont votées, les moyens de chœurs notés `teste` ou `echec` dans `regles_modeles.json` après accord, un bilan par texte rédigé (roadmap phase 6)
  - réf: `roadmap_ecriture_humaine.md` phase 6, `DOCUMENTATION/apprentissage/plan_run.json`, `DOCUMENTATION/apprentissage/propositions/textes-funky-yogi-photos.md`, `webradio/tests_state.json`
- [P1|ouvert] Clip promo L'Invariable (17 octobre 2026) : retenus dans le dossier `clip_promo\musique\retenus\` de SerenIATech (Eurodisco graine 2026, cover « Ça m'énerve » graine 42) ; écouter, améliorer refrain et variations mélodiques, choisir pour le clip ; droits du morceau de Helmut Fritz à trancher avant tout usage public du cover
  - fait quand: un morceau est choisi pour le clip, ses paroles finalisées dans `paroles_clip.md`, et la question des droits du cover tranchée
  - réf: `webradio/tests_ace/clip_atelier_invariable/config.json` (cas 7 à 22), `webradio/playlists/creation-francaise/`
- [P1|ouvert] Appliquer techniquement la validation préalable : envoyer les nouvelles générations vers les Tests et bloquer leur ajout à la diffusion ou à la rotation sans demande explicite, sauf les annonces radio (jingles urgents) et les créations d'auditeurs, diffusées directement à la demande de l'utilisateur
  - fait quand: le pipeline automatique produit d'abord des fichiers accessibles dans les Tests et aucun chemin n'ajoute un nouveau contenu à la diffusion sans demande de l'utilisateur, hors les deux exceptions
  - réf: `AGENTS.md` section Spécificités projet, `AMELIORATIONS.md`, `webradio/REGLES_GENERATION_DEV.md` sections 2.6 et 3.11, `.claude/skills/generation-morceaux/SKILL.md` étapes 6 et 7
- [P1|ouvert] Écouter la grille de voix de femme (section Tests : tests 26 à 31 en 135 s et 39 à 44 en 60 s, texte corrigé) et trancher si une version garde la voix de femme du début à la fin ; en tirer la règle du skill `generation-morceaux`
  - fait quand: une version à voix de femme stable est retenue ou la piste est abandonnée, et le skill et `REGLES_GENERATION_DEV.md` section 6 sont mis à jour
  - réf: `webradio/playlists/tests-ace/outputs/playlist_results.json`, `.claude/skills/generation-morceaux/SKILL.md`, `tests_manuels.md` n°5
- [P1|ouvert] Démo T01 « Arroser Les Roses » : version 18 retenue (voix d'homme) ; écouter sa fin et décider quoi envoyer à l'auteur (texte adapté « posté », « zoublie », à lui signaler) ; l'accord écrit de l'auteur n'a pas été demandé et le statut `VALIDE` reste interdit
  - fait quand: la version à envoyer est confirmée à l'écoute (`tests_manuels.md` n°6) et l'envoi à l'auteur est décidé
  - réf: `webradio/tests_ace/demo_lagniel/outputs/18_v18_sax_silence_poste.mp3`, `TEXTES/liste_attente.md`, `TEXTES/usage_prive/INDEX.md`
- [P1|ouvert] Compléter la commande `/generate_lyrics` (agent `textes`) : les contrôles rimes, répétitions et clichés sont ajoutés (2026-12-24), reste le lot de paroles écouté et jugé
  - fait quand: un lot test de paroles est généré dans `TEXTES/` puis écouté et jugé
  - réf: `.claude/commands/generate_lyrics.md`, `TEXTES/tools/check_lyrics.py`, `TEXTES/agent_role.md`
- [P1|ouvert] Écouter les jingles 1 à 5 de la catégorie WebRadio régénérés avec « IA » (Whisper entend « il y a ») et décider : valider puis régénérer les 14 autres (environ 17 min), ou changer la graphie
  - fait quand: prononciation validée et les 19 jingles WebRadio disent « CréaZik IA WebRadio » (ou graphie retenue appliquée)
  - réf: `D:\ServOMorph\TTS_Local\jingles_ia_batch.py`, `D:\ServOMorph\TTS_Local\jingles_ia_wav\`, `D:\ServOMorph\TTS_Local\jingles_old_mp3\`, `webradio/jingles/webradio/outputs/`
- [P1|ouvert] Valider les jingles SérénIA Tech (5 textes) et la prononciation « Sérénia Tèk » / « Traveling Sound Ouèbe Radio »
  - fait quand: textes et prononciation validés ou corrigés puis régénérés
  - réf: `D:\ServOMorph\TTS_Local\jingles_pub_texts.json`, `D:\ServOMorph\TTS_Local\jingles_pub_batch.py`, `D:\ServOMorph\TTS_Local\jingles_pub_finalize.py`
- [P2|ouvert] Profil « Olivier » : figer l'UI telle que développée pour la démo (partiellement couvert par le profil `traveling-sound`) ; chaque démo suivante = un nouveau profil dans `webradio/profiles/`
  - fait quand: l'utilisateur confirme que le profil `traveling-sound` suffit ou qu'une copie figée est créée
  - réf: `webradio/profiles/traveling-sound.json`, `file_agents.md`
- [P2|ouvert] Confirmation par la session VibeObs de l'intégration du template de délégation Codex/OpenCode (message envoyé le 2026-10-31, aucune réponse) ; aucun appel réel depuis une copie installée
  - fait quand: VibeObs confirme l'intégration ou l'utilisateur écarte le sujet
  - réf: `_templates/delegation/README.md`, `file_agents.md`
- [P2|ouvert] Analyser les votes des auditeurs quand il y en aura (`python webradio/tools/user_votes_report.py --min-votes N`) : écarter les votes de l'appareil du développeur, comparer au score de gestion, décider suppression ou pondération ; ces votes n'agissent pas sur la rotation ; un vote de test a été retiré de `user_votes.json` le 2026-10-31
  - fait quand: un rapport est produit sur de vrais votes et les décisions (suppression, poids) sont prises ou écartées
  - réf: `webradio/user_votes.json` (non versionné), `webradio/tools/user_votes_report.py`, `webradio/server.py` (`set_user_vote`)
- [P2|ouvert] Tester la régénération réelle d'une pochette par `cover_review_watch.py` (verdict « À refaire », graine différente, retour en fin de file) : jamais exécutée avec ComfyUI, seulement avec un générateur simulé
  - fait quand: une pochette marquée « À refaire » est régénérée, revient en attente de validation avec la mention « refaite 1/3 fois »
  - réf: `webradio/tools/cover_review_watch.py`, `webradio/tests/test_covers_review.py`
- [P2|ouvert] Tester `src_audio` (cover) et `reference_audio` de `ace_worker.py` sur un cas réel suivi d'une écoute, et contrôler qu'un cas sans ces champs se comporte comme avant (pytest `webradio/tests`) ; test automatique sans GPU ajouté le 2026-12-24, reste l'essai réel et l'écoute
  - fait quand: pytest `webradio/tests` passe et le cover est écouté
  - réf: `webradio/ace_worker.py` (`prepare_audio`, `task_type`), `webradio/tests_ace/clip_atelier_invariable/outputs/`
- [P2|ouvert] Aligner les descriptions de playlist avec le nombre réel de morceaux après les suppressions du 2026-10-15 (`instrumental` dit encore « 21 morceaux », `48 écarts listés le 2026-12-24, correction sur accord)
  - fait quand: les descriptions de `playlists.json` indiquent le nombre de morceaux réel
  - réf: `_docs/descriptions_playlists.md`, `webradio/playlists.json`
- [P2|ouvert] Contrôler dans le navigateur l'UI Tests (texte sur plusieurs lignes, plier/déplier) et la diffusion de `instrumental:22` et `creation-francaise:1`
  - fait quand: UI Tests contrôlée, les deux morceaux entendus à l'antenne ou signalés défaillants
  - réf: `tests_manuels.md` n°9 à 13, `webradio/listen.js`, `webradio/services.ps1`
- [P2|ouvert] Tester les modifications de pochettes sans texte et de traçabilité d'`ace_worker.py` commitées sans test complet : une pochette sur une playlist (`cover_batch.py --playlist`), puis la reprise d'une piste déjà générée avec le nouveau nom de fichier horodaté (risque de régénération), et la compatibilité avec `compress_audio.py` et la suppression de morceau
  - fait quand: une pochette est générée avec le nouveau prompt, une relance n'écrase ni ne régénère une piste `generated`, et la compression et la suppression retrouvent les fichiers nommés avec horodatage et graine
  - réf: `webradio/ace_worker.py` (`write_generation_trace`), `webradio/tools/cover_gen.py`, `webradio/tools/cover_batch.py`, `webradio/compress_audio.py`
- [P2|ouvert] Écouter et donner son avis sur le test 45 (Funky Yogi nu-disco) et le test 46 (Marie rap mélodique avec voix) de la section Tests
  - fait quand: avis donné et réglages ou graine retenus consignés, `tests_manuels.md` n°7 et n°8 vidés
  - réf: `tests_manuels.md` n°7 et n°8, `webradio/tests_ace/funky_yogi/`, `webradio/tests_ace/marie_rap/`
- [P2|ouvert] Avant le déploiement : retirer la section « Tests » (ou la verrouiller), trancher la valeur de `CREAZIK_DEV_UNIFIED` (à 1 dans `services.ps1` : administration accessible derrière la passerelle), retirer cadenas et lien admin de l'UI auditeur, ajouter des quotas au plugin morceau, renforcer les mots de passe admin et Olive, remplacer les noms d'artistes des titres de playlists par des genres, trancher l'exposition des boutons Renommer/Supprimer, refermer `/api/dynamics`, retirer ou verrouiller le bouton « Test » et la section « Pochettes »
  - fait quand: `CREAZIK_DEV_UNIFIED` tranché, aucun nom d'artiste public, dynamique, Tests et quotas en place, mots de passe renforcés
  - réf: `AMELIORATIONS.md`, `webradio/REGLES_GENERATION_DEV.md` sections 3.4, 3.6, 3.7, 3.12 et 5.5, `webradio/server.py`
- [P2|ouvert] Confirmer le seuil `0.688` de `jlayout` dans `webradio/motion.js` (corriger ou assumer)
  - fait quand: l'utilisateur confirme ou demande la correction
  - réf: `git diff webradio/motion.js`, `AMELIORATIONS.md`
- [P2|ouvert] Choisir parmi les propositions de réaménagement de l'UI admin et décider du sort de `ui.html`
  - fait quand: l'utilisateur a tranché et les choix retenus sont appliqués
  - réf: `webradio/radio.html`, `webradio/ui.html`
- [P3|ouvert] Décider si le vote unique par cookie suffit (un auditeur qui efface ses cookies ou change d'appareil revote) et si les votes auditeurs doivent un jour influer sur la rotation
  - fait quand: décision prise et appliquée
  - réf: `webradio/server.py` (`_voter_id`, `VOTER_COOKIE_USER`)
- [P3|ouvert] Décider du sort des fichiers non versionnés (sauvegarde `radio_db_avant_remise_a_zero_2026-10-15.db`, MP3 de `TEXTES/artistes/Marie/`, `_archive_docs/`, `ad.png`, `liste_musiques_queue.md`, `webradio/jingles/annonces/`, `TEXTES/Marie-1.md`) et relire `miracle.md` et `truc.md` (modifiés, repassés `A_RELIRE`)
  - fait quand: l'utilisateur tranche et `git status` ne montre plus de résidus sans décision
  - réf: `_docs/tri_non_commites.md`, `.gitignore`, `TEXTES/artistes/funky-yogi/textes/`
- [P3|ouvert] Poursuivre la génération musicale en rotation (`/start_generation`, service `generation` arrêté ; `series.txt` nettoyé le 2026-10-15 ; contrôle automatique à la suppression d'une playlist encore à faire) et retirer de « idée de playlist.md » chaque entrée terminée
  - fait quand: toutes les pistes prévues sont générées et les entrées terminées sont retirées de la liste d'idées
  - réf: `webradio/run_rotation.py`, `webradio/series.txt`, `idée de playlist.md`
- [P3|ouvert] Mise en ligne permanente : VPS Linux (systemd, Caddy ou Cloudflare, sous-domaine `radio.serenia-tech.fr`, rsync des mp3) ; Vercel, Render gratuit et Netlify écartés ; fonctionnement du serveur sous Linux non testé
  - fait quand: décision de déployer prise et VPS commandé, ou piste abandonnée
  - réf: `webradio/ARCHITECTURE_WEBRADIO.md` section 8.3 bis
- [P3|ouvert] Confirmer l'interprétation « Mike Fields = Mike Oldfield »
  - fait quand: l'utilisateur confirme ou corrige
  - réf: `PLAN_WEBRADIO.md` section 4.5
- [P2|ouvert] Annonce aux auditeurs (règle 3.11) pour la pub robot et le retrait de la création d'image : proposer à l'utilisateur
  - fait quand: annonce diffusée ou écartée
  - réf: `webradio/tools/annonce.py`, `webradio/REGLES_GENERATION_DEV.md` section 3.11

- Backlog : 4 entrées (dette 2, amélioration 1, piste 1) — `_contexte/backlog.md`

## Contexte chaud
- Zik : fichiers `webradio/zik*`, lus à chaque requête (incrémenter `?v=N` dans `zik.html`, v=74) ; un nouveau fichier demande `STATIC_FILES` et un redémarrage `-Only serveur`. Aucun son écouté par Claude : tout jugement sonore vient de l'utilisateur.
- Tests manuels Zik rangés dans `webradio/tests_manuels.md`, distinct de `tests_manuels.md` à la racine.
- Source des tâches : `roadmap_dynamique.md` (les `roadmap_*.md` en phases restent) ; les branchements (CLAUDE.md, `on_start.md`, `close.md`) ne sont pas faits.
- Relance de la radio après redémarrage (démarrage automatique non constaté), depuis PowerShell dans `webradio/` : `.\services.ps1 start -Only serveur` puis `.\services.ps1 start -Only annonces`. Ne pas lancer `start` sans `-Only` : il démarre aussi la génération.
- Port 5000 : passerelle (autre projet, ne pas arrêter). Radio en marche : 127.0.0.1:5010 (public, préfixe `/creazik`) et 5012 (admin local ; 5001 est pris par `stt_server.py`, autre projet) ; annonces 5011. Coordination avec la session OrguIA.
- Pause GPU : `webradio/gpu_pause.flag` en place ; la file de morceaux d'auditeurs attend. Génération par le portail VertIA uniquement.
- Roadmap écriture humaine : phase 6 en cours (écoute des 19 versions Funky Yogi). `roadmap_nuit_autonome.md` : phases 1 à 8 exécutées le 2026-10-15 ; à archiver sur accord.
- UI unique : profils, comptes (`user_accounts.json` hors git), plugins déclaratifs ; la création d'image est supprimée (2026-12-22). Démarrer les services depuis PowerShell (`services.ps1`), pas Git Bash. Suivi des agents : `suivi_travail/etat.json` et `file_agents.md`.
- Délégation : Codex via `_codex/run_codex.ps1`, OpenCode gratuit via `_codex/run_opencode.ps1` (briefs autonomes) ; jamais de génération d'image ou de musique par un service cloud.
- Commandes `/tel` et `/pc` (mode téléphone), `/jingle` (annonce) ; annonce radio uniquement pour un changement visible dans l'UI auditeur (règles 3.11).
- Avant une génération GPU, vérifier la VRAM libre (environ 1 Go pris par Windows) et que ComfyUI est arrêté.
- `listen.js` : commiter avec `git -c core.autocrlf=false` pour garder ses fins de ligne.

# Session du 2027-01-01

## Décisions prises
- Zik : deuxième interface derrière la passerelle (boîte à rythmes puis studio), pensée pour le téléphone.
- Harmonie par règles, sans LLM ; samples CC0 hébergés avec l'appli.
- Pas d'envoi de morceaux Zik vers la web radio : la roadmap Zik studio s'arrête au fichier WAV.

## Livrables produits ou modifiés
- `webradio/zik*` : patterns, playlist, mixeur et effets, notes et accords, librairie de sons : faits.
- `webradio/zik-morceaux.js` : trois morceaux écrits par l'IA, dans « Créations IA ».
- Export WAV (bouton dans la barre d'outils) ; `webradio/samples/`, `DOCUMENTATION/zik/`.
- `roadmap_zik_melodique.md`, `roadmap_zik_studio.md` : toutes les phases faites.

## Hypothèses validées / invalidées
- VALIDE : 28 tests Zik et passerelle passés ; morceaux IA et export WAV validés par l'utilisateur.
- EN ATTENTE : contrôles iPhone n°62 à 70 ; préférences (866 votes sur 884, 395 différences, non appliquées).

## Prochaine étape exacte
Faire les contrôles iPhone Zik restants, puis décider de l'archivage des deux roadmaps Zik.

## Question bloquante pour la session suivante
Appliquer la proposition de préférences (`diff_preferences.py --appliquer`) ?
