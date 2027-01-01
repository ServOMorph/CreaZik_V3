# Session du 2026-10-06 (précédente, première moitié)

## Décisions prises
- Garder les noms d'artistes pendant le développement ; les remplacer par des genres descriptifs avant le déploiement.
- Retirer « Playlist » des titres affichés et remplacer les libellés « Perso » par des intitulés descriptifs.
- À la demande de l'utilisateur, arrêter tous les services et processus WebRadio et ComfyUI ; laisser le tunnel Cloudflare et les applications d'autres projets intacts.

## Livrables produits ou modifiés
- `webradio/tools/cover_gen.py` : prompt de pochette en trois lignes + négatifs renforcés (commité à la clôture).
- `webradio/radio.html` : programmation admin restaurée avec ajout de morceaux/playlists et recherche.
- `webradio/playlists.json` : 88 libellés harmonisés, sans préfixe « Playlist » ni « Perso ».
- `webradio/REGLES_GENERATION_DEV.md`, `AMELIORATIONS.md` : précaution juridique et remplacement des noms d'artistes prévu avant déploiement.
- Génération des pochettes interrompue proprement dans son état de reprise : 107 images créées, 804 manquantes au dernier statut.
- `.claude/commands/replace_downvoted_tracks.md` créé puis supprimé à la demande de l'utilisateur.

## Hypothèses validées / invalidées
- VALIDE : prompt de pochette en trois lignes explicites (titre, playlist, date) : texte correct sur 2 essais (flamenco, médiéval).
- VALIDE : services WebRadio à l'arrêt, port ComfyUI 8189 fermé, 1714 MiB de VRAM utilisés (applications Windows).
- EN ATTENTE : reprise des pochettes ; contrôles manuels iPhone et jingles ; renommage des titres d'artistes avant le déploiement.

## Prochaine étape exacte
Relancer `/generate_covers` pour reprendre les pochettes manquantes.

---

# Session du 2026-10-07

## Décisions prises
- Jingles : voix féminine Chatterbox (timbre synthétique), 1 s de silence en tête, rangés dans `webradio/jingles/` par catégorie (WebRadio, Traveling Sound, SérénIA Tech), mélangés, un tous les 5 morceaux.
- UI auditeur : cadre visuel unique centré, cycle de phases de 5 s (pochette, animations, pub 9 s, animations, pochette) avec transitions animées ; mascotte masquée ; pubs SérénIA Tech et Traveling Sound cliquables, charte Traveling Sound.
- Dynamique : boutons Slow/Medium/High réservés à l'admin ; le choix du développeur remplace l'énergie mesurée (poids 1).
- Nom affiché « CréaZik IA WebRadio » partout ; la voix dit « IA » (test sur 5 jingles).

## Livrables produits ou modifiés
- `webradio/jingles/`, `playlists.json`, `radio_engine.py`, `server.py` : jingles hors playlists, catégories, route statique `/jingles/`, dynamique admin.
- `webradio/radio.html` : jingles par catégories repliables, lecture et texte des jingles, libellé du poids de dynamique.
- `webradio/listen.html`, `listen.css`, `listen.js`, `motion.js`, `radio_content.json` : cycle visuel, transitions, pubs et charte.
- `TEXTES/`, `.claude/memory.md` : dossier de textes de test ; mémoire « mode dev ».

## Hypothèses validées / invalidées
- VALIDE : 25 tests du moteur passent ; serveur redémarré, mp3 des 3 catégories servis (HTTP 200) ; catalogue de 29 jingles chargé ; rendu des pubs Traveling Sound validé par l'utilisateur.
- INVALIDE : la transcription Whisper n'a pas pu confirmer « IA » (elle écrit « il y a ») : à trancher à l'écoute.
- EN ATTENTE : écoute des jingles 1 à 5 « IA » et des jingles SérénIA Tech ; contrôles iPhone ; affichage réel des catégories repliables dans l'admin.

## Prochaine étape exacte
Écouter les jingles 1 à 5 dans l'admin, trancher la prononciation de « IA », puis régénérer les 14 autres si elle convient.

## Question bloquante pour la session suivante
La prononciation « I A » des jingles WebRadio convient-elle ?

---

# Session du 2026-10-08 (légende animée, cadrage des paroles)

## Décisions prises
- Légende du visuel (titre / description) : défilement vertical alterné toutes les 3,5 s, validé sur iPhone par l'utilisateur.
- Travail en parallèle réparti en deux agents de zone : `textes` (paroles françaises, commande `/generate_lyrics` à créer) et `modeles_llm` (autres modèles musicaux).
- Paroles : le nom d'artiste ne sert que de consigne de style interne, jamais dans un titre, un caption ou une attribution publics.

## Livrables produits ou modifiés
- `webradio/listen.js`, `webradio/listen.css` : légende animée (`setCaption`, `startCaptionTyping`) ; première version en frappe remplacée par le défilement.
- `webradio/REGLES_GENERATION_DEV.md` : règle de légende et cadrage des paroles.

## Hypothèses validées / invalidées
- VALIDE : défilement de la légende correct sur iPhone (contrôle utilisateur).
- EN ATTENTE : qualité réelle des paroles produites par la future commande, à juger à l'écoute.

## Prochaine étape exacte
Lancer `/start textes` dans une session dédiée et créer `/generate_lyrics` ; écouter v7 à v9 des tests ACE si ce n'est pas fait.

## Question bloquante pour la session suivante
Aucune
---

# Session du 2026-10-09 (section Tests, démo T01, graine ACE, titrage)

## Décisions prises
- Section « Tests » dans l'UI admin (liste récente d'abord, pouces, suppression, position, repère « Jamais écouté », numéro unique par test) ; police Sora embarquée ; titre et date sur la pochette.
- Démo T01 : version 18 retenue (voix d'homme, `[Silence]`, texte adapté « posté », « zoublie ») ; voix de femme non retenue, instable.
- Graine ACE corrigée (`use_random_seed=False`) ; paroles contrôlées par `check_lyrics.py` avant lancement.

## Livrables produits ou modifiés
- `webradio/server.py`, `listen.js`, `listen.css`, `listen.html`, `motion.js`, `radio_engine.py`, `radio.html`, `ace_worker.py`, `fonts/` : voir `CHANGELOG.md` v1.7 ; correctifs de revue de code appliqués.
- `TEXTES/tools/check_lyrics.py`, `.claude/commands/generate_lyrics.md`, `.claude/skills/generation-morceaux/SKILL.md`, `webradio/REGLES_GENERATION_DEV.md`, `tests_manuels.md`, `AMELIORATIONS.md` : mis à jour.
- Pochettes : lot terminé (175 créées, 256 exclues pour score négatif).

## Hypothèses validées / invalidées
- VALIDE : la graine n'était pas appliquée ; volume des jingles réglable fonctionnel sur iPhone ; version 18 de la démo jugée bonne par l'utilisateur.
- INVALIDE : essais « seed » antérieurs du test Marie et de la démo ; duo homme/femme par balises de section.
- EN ATTENTE : voix de femme stable ; titrage sur iPhone ; relecture de la revue de code.

## Prochaine étape exacte
Écouter la grille voix de femme et valider le titrage sur iPhone ; relancer analyse et compression avant la prochaine génération musicale.

## Question bloquante pour la session suivante
Une voix de femme stable est-elle obtenue sur l'une des versions de la grille ?

---

# Session du 2026-10-10

## Décisions prises
- Comparer ACE-Step 1.5, MusicGen Small et HeartMuLa OSS 3B sur dix briefs communs, en séparant les seuils techniques de l'écoute humaine.
- Garder les sorties techniquement invalides de HeartMuLa dans l'UI pour rendre leurs défauts observables.

## Livrables produits ou modifiés
- `MODELES_LLM/sorties/campagne_2026-10-09/` : 30 sorties comparatives, sidecars, manifest et journaux de tentatives.
- `webradio/playlists/tests-modeles/outputs/playlist_results.json` : 30 entrées de cette campagne exposées dans trois dossiers de modèles, en plus des dix pistes Stable Audio antérieures.
- `MODELES_LLM/registre_campagne.py` et `DOCUMENTATION/` : suivi reproductible et documentation des modèles et critères.

## Hypothèses validées / invalidées
- VALIDE : ACE-Step et MusicGen Small passent les contrôles techniques sur les dix briefs chacun ; écoute humaine en attente.
- VALIDE : HeartMuLa passe techniquement sur cinq briefs sur dix ; cinq sorties restent consultables comme invalides.
- INVALIDE : toutes les sorties HeartMuLa seraient techniquement recevables -> écrêtage probable sur cinq pistes, durée insuffisante sur l'une d'elles.
- EN ATTENTE : jugement artistique à l'écoute des 30 pistes dans l'UI.

## Prochaine étape exacte
Écouter les 30 pistes comparatives dans la section Tests et renseigner le résultat humain dans l'UI.

## Question bloquante pour la session suivante
Aucune

---

# Session du 2026-10-10

## Décisions prises
- Soumettre tout nouveau contenu destiné à la WebRadio à l'interface de Tests ; aucune diffusion sans demande explicite, même après validation.
- Classer les paroles par artiste : Funky Yogi et Marie ; l'utilisateur déclare disposer des droits sur ces textes.

## Livrables produits ou modifiés
- `AGENTS.md`, `.claude/memory.md`, `webradio/REGLES_GENERATION_DEV.md`, `AMELIORATIONS.md` : règle de validation préalable et action d'application technique.
- `TEXTES/artistes/funky-yogi/`, `TEXTES/artistes/Marie/`, `TEXTES/INDEX.md` : paroles et attribution rangées ; références des tests Marie mises à jour.
- Essais ACE temporaires générés, écoutés puis supprimés à la demande de l'utilisateur ; référence radio conservée.

## Hypothèses validées / invalidées
- INVALIDE sur « Soul du matin » : `shift=3` n'a pas apporté le groove et la précision souhaités par rapport à la référence.
- Selon l'écoute de l'utilisateur, les essais « Funky Yogi » avec moins de styles mêlés sont meilleurs ; cela ne démontre pas une règle générale pour le modèle.

## Prochaine étape exacte
Poursuivre les contrôles manuels restants ; si une nouvelle génération est demandée, la placer dans les Tests avant toute diffusion.

## Question bloquante pour la session suivante
Aucune

---

# Session du 2026-10-10 (précédente)

## Décisions prises
- Graine toujours imposée (>= 0) pour les tests ; passage obligatoire par les Tests ajouté au skill (étapes 6 et 7).
- « Garde » = ranger le MP3 et son sidecar chez l'artiste (mémoire projet).
- Instrus de Marie : générer 5 graines, trier à l'écoute ; l'intro courte n'est pas le critère décisif.
- Nom d'artiste cité en inspiration jamais dans le caption ni le titre d'un test.

## Livrables produits ou modifiés
- `webradio/ace_worker.py`, `tools/cover_gen.py`, `tools/cover_batch.py`, `.claude/commands/generate_covers.md` : changements antérieurs identifiés (traçabilité, pochettes sans texte), commités, test complet en attente ; `ace_worker.py` lit `lyrics` pour un instrumental.
- `.claude/skills/generation-morceaux/SKILL.md`, `.claude/memory.md`, `tests_manuels.md`, `TEXTES/artistes/Marie/INDEX.md` : mis à jour.
- `TEXTES/artistes/Marie/` : 2 instrus et `tops_instrus/` (MP3 non commités) ; tests Funky Yogi, Marie rap et instrus dans `webradio/tests_ace/`.

## Hypothèses validées / invalidées
- VALIDE : sidecar et manifeste écrits pour chaque génération ; 150 s sans décodage VAE sur CPU (graines testées).
- INVALIDE : intro de 10 s réglable (beat entre 14 et 30 s selon graine et tempo) ; premier style Funky Yogi (electro-funk, 3 graines) rejeté et supprimé.
- EN ATTENTE : avis sur les tests 45 et 46 ; effet réel de 70 contre 130 BPM, de « binaire » et du piano à graine égale.

## Prochaine étape exacte
Tester les pochettes sans texte et la reprise de piste d'`ace_worker.py`, puis appliquer techniquement la validation préalable dans le pipeline automatique.

## Question bloquante pour la session suivante
Aucune

---

# Session du 2026-10-12

## Décisions prises
- Réorientation vers l'écriture humaine : Funky Yogi mis en musique (electro, funk, disco, soul ; ~120 BPM, un à 100 et un à 95), ACE seul, 150 s au plus, échec technique = nouvelle graine.
- Apprentissage fondé sur les seuls votes radio ; `preferences.json` mis à jour seulement avec accord, diff présenté par `/close`.
- Chansons françaises retirées de la diffusion (14 versions gardées) ; boucle désactivée.
- Clip L'Invariable : disco funk puis groupe vocal Eurodisco ; retenus dans `clip_promo/musique/retenus/` ; playlist `creation-francaise` créée.
- À chaque ajout de morceau à la WebRadio : prendre les JSON avec (mémoire projet).

## Livrables produits ou modifiés
- `OUTILS/` (extraction, apprentissage, run_textes), `DOCUMENTATION/apprentissage/`, `DOCUMENTATION/APPRENTISSAGE.md` : outils et données, 15 tests passés ; `roadmap_ecriture_humaine.md` : statuts à jour.
- `TEXTES/artistes/funky-yogi/textes/` : 10 textes `RELU` ; 19 versions générées (tests 47 à 65).
- `webradio/ace_worker.py`, `server.py`, `listen.js`, `listen.css`, `radio_engine.py` : graine effective, entrées `planned`, UI Tests, référence audio et cover.
- `webradio/playlists/instrumental/` (morceau 22), `playlists/creation-francaise/` (nouvelle), `webradio/tests_ace/clip_atelier_invariable/` (cas 1 à 22).

## Hypothèses validées / invalidées
- VALIDE : run automatique de 19 versions ; graine enregistrée sur génération réelle ; cover et référence audio s'exécutent (journal « cover task », référence dans le sidecar).
- VALIDE : serveur du port 5000 relancé, tunnel atteint, lecture confirmée sur téléphone après le rattrapage du moteur ; serveur Eleventy parasite du port 5000 arrêté sur demande.
- EN ATTENTE : écoute des 19 versions, des chœurs, du clip, du cover et des voix Eurodisco ; effet réel de la référence audio.
- INVALIDE : aucune.

## Prochaine étape exacte
Écouter et voter les 19 versions Funky Yogi, valider le diff des préférences, puis rédiger le bilan par texte (phase 6).

## Question bloquante pour la session suivante
Quel morceau du clip L'Invariable est retenu, et les droits du cover de Helmut Fritz sont-ils réglés ?

---
# Session du 2026-10-15

## Décisions prises
- Morceaux à score négatif du catalogue diffusé supprimés (8 versions françaises incluses), playlists vides supprimées, scores remis à zéro avec archive des votes lue par le calcul de préférences.
- Validation de la playlist « Blues-rock guitare claire » après test : 4 morceaux négatifs supprimés, 6 intégrés à la rotation.
- Revue des pochettes par page locale (et non artefact claude.ai) avec script de régénération, plafond de 3 refus par pochette ; pas de push pendant l'exécution autonome.

## Livrables produits ou modifiés
- `DOCUMENTATION/apprentissage/` : liste figée des négatifs, diff, règles proposées, archive de votes, journal de suppression ; `OUTILS/apprentissage/calculer_preferences.py` : archives sommées (tests : 8 passent).
- `webradio/` : `covers_review.py`, `tools/cover_review_watch.py`, routes et section « Pochettes », bouton « Test » (`radio_engine.py`), boutons plier/déplier (`listen.*`, `radio.html`), playlist `blues-rock-guitare` (config, 6 morceaux) : commités, tests `webradio/tests` : 40 passent.
- `roadmap_nuit_autonome.md` : exécutée, journal et bilan.

## Hypothèses validées / invalidées
- VALIDE : suppression en masse et remise à zéro des scores ; archive retrouvant 857 votes ; 10 morceaux de la nouvelle playlist générés du premier coup ; playlist testée à l'écoute par l'utilisateur (6 positifs, 4 négatifs).
- EN ATTENTE : section « Pochettes », bouton « Test » et boutons plier/déplier vérifiés seulement au navigateur avec des réponses simulées ; régénération réelle d'une pochette ; règles tirées des négatifs ; préférences.
- INVALIDE : aucune.

## Prochaine étape exacte
Arrêter le mode Test, juger les pochettes dans la section « Pochettes », puis écouter et voter les 19 versions Funky Yogi et valider les préférences et règles (phase 6).

## Question bloquante pour la session suivante
Quel morceau du clip L'Invariable est retenu, et les droits du cover de Helmut Fritz sont-ils réglés ?

---

# Session du 2026-10-23

## Décisions prises
- UI auditeur séparée (`webradio/user.html`) servie à la racine du port 5000 ; sans Suivant, Slow/Medium/High, remise à zéro ni administration ; pouces à vote unique exclusif ; commentaires restaurés ; dev (`/listen.html`, `/radio.html`) inchangé.
- Votes auditeurs collectés à part, sans effet sur la rotation, pour analyse manuelle avant toute suppression ou pondération.
- Pubs et jingles Traveling Sound supprimés (demande de l'utilisateur : toutes les pubs).
- Revue de l'UI auditeur dans un artefact claude.ai (modèle SHORTS) ; lecture du son dans l'artefact impossible.

## Livrables produits ou modifiés
- `webradio/user.html`, `webradio/listen.js` (`USER_UI`), `webradio/server.py` (racine, `/user.html`, votes auditeurs séparés) : fonctionnels, vérifiés en HTTP, page v2 jamais chargée dans un navigateur.
- `webradio/radio_engine.py` + test : rattrapage en accéléré après arrêt corrigé.
- `webradio/tools/user_votes_report.py` + 3 tests : rapport des votes auditeurs (lecture seule), jamais lancé sur de vrais votes.
- `revue_ui_user/` : artefact de revue (https://claude.ai/artifact/SCjtgCNBYAQhEMr56zaFuU).
- `radio_content.json`, `playlists.json`, `jingles/traveling-sound/` : pubs Traveling Sound retirées.

## Hypothèses validées / invalidées
- VALIDE : `/` du port 5000 et du tunnel servent l'UI auditeur (HTTP) ; vote, remplacement et remise à zéro côté serveur sur un morceau réel ; `votes.json` inchangé ; 41 tests passent.
- INVALIDE : afficher le son de la radio dans l'artefact -> pivot vers écoute sur localhost ou maquette (choix en attente).
- EN ATTENTE : v2 jamais chargée dans un navigateur ni sur iPhone ; rapport de votes sur de vrais votes ; cause du téléphone qui affichait l'UI dev (URL `/listen.html` supposée, non confirmée).

## Prochaine étape exacte
Charger `user.html` dans un navigateur et sur iPhone via la racine du tunnel, contrôler pouces, commentaires et absence de pubs Traveling Sound, puis publier la capture v2 dans l'artefact.

## Question bloquante pour la session suivante
Écoute du son pour la revue : option 1 (localhost) ou option 2 (maquette dans l'artefact avec quelques morceaux téléversés) ?
---
# Session du 2026-11-05

## Décisions prises
- UI unique sur le port 5000 en plugins (profils `classique` et `traveling-sound`, comptes par identifiant, admin avec ses cartes et boutons Précédent/Suivant globaux) ; plugins image et morceau d'auditeurs, jingle texte en admin ; tout en file GPU sans quota (choix de l'utilisateur).
- Création d'auditeur diffusée à tous, précédée d'un jingle ; annonces radio = jingles urgents, hors gestion IA/code.
- Délégation à Codex et OpenCode gratuit, template réutilisable `_templates/delegation/`.
- Stop motion : piste « robot batteur » retenue, 3 poses par seconde + images de transition générées ; quatre autres pistes supprimées.
- Pause GPU maintenue à la fin de la session de travail ; port 5000 laissé à l'autre projet.

## Livrables produits ou modifiés
- Commit `7181805` (84 fichiers, sans push) : UI unique, profils, comptes, plugins, files image/morceau, délégation, commandes `/jingle` `/tel` `/pc` : 99 tests passés selon l'agent, smoke test admin 28/28 local et tunnel.
- `webradio/tests_visuels/stop_motion/` (ignoré par git) : robot batteur (7 poses, 7 transitions), `assemble.py`, `run_transitions.py` ; planche republiée.
- `file_agents.md`, `webradio/REGLES_GENERATION_DEV.md` (sections 3.10 à 3.12, 4, 6) : mis à jour.

## Hypothèses validées / invalidées
- VALIDE : connexion admin au formulaire, anonyme/Olive/admin au navigateur, routes admin refusées à Olive ; 35 transitions générées (65 s chacune) ; cadence de 3 poses par seconde convient à l'utilisateur.
- INVALIDE : fondu enchaîné entre poses -> pivot vers de vraies images générées, demandé par l'utilisateur.
- EN ATTENTE : rien écouté, iPhone non testé, plugins image et morceau jamais testés après la pause GPU, fin de v9 non confirmée.

## Prochaine étape exacte
Décider de l'usage du robot batteur animé, confirmer la fin de v9 avec la session LLM puis supprimer `gpu_pause.flag` et tester image admin et morceau d'auditeur ; ensuite contrôles manuels 18 à 24 sur iPhone.

## Question bloquante pour la session suivante
Où utiliser l'animation du robot batteur (visuel de l'UI auditeur, pub, autre) ?

---

# Session du 2026-12-23

## Décisions prises
- Pub animée « robot batteur » (poses fautives retirées) intégrée à la radio.
- Radio derrière la passerelle (`/creazik`), qui sert l'UI dev avec administration après connexion ; annonces externes par jeton local.
- Création d'image supprimée pour auditeurs et admin ; génération conservée pour pochettes et affichage.

## Livrables produits ou modifiés
- Commits `99f67a1` et `6a2f177`, sans push : passerelle, `annonce_api.py`, pub robot, `tools/admin_password.py`, retrait de la création d'image ; 96 tests passés au dernier passage.
- Préférences recalculées (866 votes sur 884, 395 différences) : proposition en attente, non appliquée.

## Hypothèses validées / invalidées
- VALIDE : routes `/creazik/` en local sur 5010, API d'annonces (401 et 400), jingle habillé généré (non diffusé).
- EN ATTENTE : connexion via la passerelle, annonce réelle, iPhone, écoute du jingle.

## Prochaine étape exacte
Après redémarrage de la passerelle : faire contrôler par l'utilisateur la connexion avec le nouveau mot de passe et la première annonce ; finir la phase 1 de la roadmap webradio, puis la phase 2.

## Question bloquante pour la session suivante
Aucune

---
# Session du 2026-12-24

## Décisions prises
- Cadre du 2026-12-23 appliqué : phase 2 (catalogue et classement) codée ; serveur radio relancé à la demande de l'utilisateur.
- Nuit du 24 : roadmap dynamique créée et suivie ; commit local des fichiers de la nuit autorisé, sans push.

## Livrables produits ou modifiés
- `1ff67c8`, `cdb73ee`, `5cb6958` : contrôle iPhone n°26, catalogue, suppression résistante au verrou, retrait de `series.txt`, noms sur pochettes, contrôles de paroles, tests (110 passés depuis `webradio/`).
- `roadmap_dynamique.md`, `_docs/tri_non_commites.md`, `_docs/descriptions_playlists.md`.
- Fichiers de clôture écrits, non commités.

## Hypothèses validées / invalidées
- VALIDE : routes du catalogue actives (401 sans connexion) après relance.
- INVALIDE : suite complète lancée depuis la racine -> un test de passerelle dépend du dossier courant ; lancer depuis `webradio/`.
- EN ATTENTE : contrôles écran, iPhone et écoute ; nouveau code de la nuit chargé au prochain redémarrage ; préférences (395 différences, 866 votes sur 884).

## Prochaine étape exacte
Après le redémarrage de Windows : relancer la radio (contexte chaud), puis voir le travail du jour ; contrôles n°26 et n°28.

## Question bloquante pour la session suivante
Commiter les fichiers de clôture ?

---
# Session du 2026-12-26

## Décisions prises
- « Favoris uniquement » sans favori : la programmation normale continue.
- Route publique `/api/skip` supprimée ; pause GPU maintenue.
- Administration locale sur 5012 (24/12).

## Livrables produits ou modifiés
- `493d09a` : correctif OrguIA (15 défauts). `49854e2` : `/api/skip` supprimée.
- `7e2fb23` : verrou des résultats de Tests, `tools/learning_report.py`, dossiers par texte source.
- `7df211f` : octet NUL de `listen.js`, agent `ui-design`, `AMELIORATIONS.md`.

## Hypothèses validées / invalidées
- VALIDE : 228 tests passés au dernier passage.
- INVALIDE : lots de tests lancés ensemble -> un test de délai a échoué une fois, réussi seul.
- EN ATTENTE : contrôles iPhone ; verrou et dossiers non actifs avant redémarrage ; préférences (866 votes sur 884).

## Prochaine étape exacte
Décider du complément OrguIA (non installé), redémarrer le serveur, puis faire les contrôles iPhone.

## Question bloquante pour la session suivante
Poser le complément et redémarrer le serveur et les annonces ?
