# Tests manuels en attente

1. iPhone, écran verrouillé et Safari en arrière-plan : la radio continue de jouer depuis le passage par le circuit audio Web Audio sur iOS (volume des jingles et baisse du morceau désormais appliqués sur iPhone).
2. iPhone, connecté en admin, carte admin « Tests » de la page `/` : liste de dossiers (nom lisible, nombre de versions, badge « N jamais écoutés », dossiers à écouter en tête), ouverture d'un dossier et retour par « Dossiers », lecture d'une version, barre de position, pouces haut/bas, commentaire (icône bulle : saisie, enregistrement, affichage sous le morceau, effacement par champ vide), suppression d'une version, badge « Jamais écouté » qui disparaît au premier clic sur lecture. La suppression d'une version en cours de lecture doit réussir (fichier supprimé au prochain affichage). Le bouton « Test » est désormais dans la carte « Outils radio ».
3. iPhone, titrage sur la pochette (titre centré en haut, date en bas à droite) : aucun titre ne déborde de l'image, y compris les longs titres (« Les souliers de ma grand-mère - Chant de chorale ») et « Nuit de cristal » ; taille lisible entre 375 et 430 px de large.
4. iPhone, police Sora : en-tête, morceau en cours, légende animée, titres de section et pubs SérénIA / CréaZik en Sora ; aucun titre de pub ne sort du cadre.
5. Écoute de la grille voix de femme (section Tests) : numéros 26 à 31 (135 s) et 39 à 44 (60 s, texte avec « posté » et « zoublie »). Noter pour chacune si la voix reste féminine du début à la fin ; en tirer une règle pour le skill `generation-morceaux`.
6. Écoute de la version 18 de la démo T01 (voix d'homme, silences `[Silence]`) : texte complet chanté sans coupure de l'outro, « Arroser les roses » présent à chaque fois, « posté » et « zoublie » prononcés comme voulu.
7. Écoute du test 45 (dossier « Funky Yogi » de la section Tests : nu-disco funk, 116 BPM, fa dièse mineur, graine 42, texte `TEXTES/artistes/funky-yogi/paroles.md`) : dire si le style convient, la voix et le refrain ; ajouter un commentaire dans l'UI.
8. Écoute du test 46 (avec voix ; l'instrumental du même réglage est conservé dans `TEXTES/artistes/Marie/Marie-1_instru.mp3`) (dossier « Marie » de la section Tests : rap mélodique introspectif, 130 BPM, graine 42, texte complet de 63 lignes en 135 s) : demander son avis à l'utilisateur (style par rapport aux références, voix, débit trop rapide ou non) et noter la graine ou les réglages à retenir.
9. Radio en boucle (écoute au navigateur et sur iPhone, connecté en admin) : onglet des playlists, bouton « Boucle : activée/désactivée » par playlist, repère « ↻ boucle », ligne « Playlists en boucle » avec « Tout désactiver » ; la radio ne joue que les 14 versions de « Les souliers de ma grand-mère » et « Les gars de la côte » (perso et les six francais_tests-*), jamais deux fois le même d'affilée ; un score négatif sort le morceau de la diffusion. Voter, puis noter les versions les mieux notées.
10. Première génération réelle après la modification de `ace_worker.py` (graine tirée et enregistrée) : vérifier dans `playlist_results.json` et le sidecar `.metadata.json` que `seed` et `seed_source` sont présents, et qu'une même graine redonne un audio presque identique.
11. Relecture des 10 textes extraits des photos (`TEXTES/artistes/funky-yogi/textes/`, statut `A_RELIRE`) : comparer chaque fichier à sa photo (accents, lignes manquantes, annotations manuscrites restées, « Camélon » pour « Caméléon » à vérifier), corriger, puis demander le passage du statut à `RELU`.
12. Proposition `DOCUMENTATION/apprentissage/propositions/paroles-funky-yogi.md` : choisir les styles (A, B, C) et accepter ou refuser les adaptations 1 à 9 ; relire aussi `preferences.proposition.json` via `diff_preferences.py` et valider ou refuser `--appliquer`.
13. Section Tests, connecté en admin (navigateur et iPhone) : dossier « Funky Yogi · Test des choeurs » avec 12 tests « À faire » (cadre en pointillés, titre et description sur plusieurs lignes, boutons « Répondre » et « Supprimer » en dessous) ; répondre par commentaire ; vérifier aussi qu'une version écoutable affiche titre, caption et description complets, avec boutons J'aime / Pas aimé / Commentaire / Supprimer sur une ligne en dessous, et que la lecture, la barre de position et le commentaire fonctionnent toujours. Vérifier aussi le plier/déplier : chaque test est replié par défaut (titre et badge seulement), la flèche à droite le déplie (description, caption, commentaire, boutons), « Tout déplier » / « Tout replier » dans un dossier, un test en lecture garde sa barre de position même replié, et ouvrir le commentaire déplie le test.
14. Clip L'Invariable : écouter les morceaux retenus (Eurodisco graine 2026 et cover « Ça m'énerve » graine 42, dossier retenus de clip_promo/musique) ; juger refrain, voix, kick, variations mélodiques ; décider lequel va dans le clip et trancher les droits du cover. Contrôler aussi à l'antenne le morceau creation-francaise:1 et instrumental:22 après relance du serveur.
15. iPhone, connecté en admin : bouton « Tout plier / Tout déplier » dans la carte admin « Programmation » de la page `/` (plie ou déplie les quatre blocs, libellé qui bascule) et bouton « Tout déplier / Tout replier » en haut de la carte « Gestion WebRadio » (page `radio.html` embarquée) (plie ou déplie les neuf sections de premier niveau) ; contrôler le libellé, la taille de la zone tactile et l'absence de débordement horizontal.
16. Carte admin « Pochettes » (page `/`, connecté en admin, navigateur et iPhone) : les pochettes s'affichent en grand une par une avec les boutons « Valider » et « À refaire » ; après « À refaire », le script `webradio/tools/cover_review_watch.py` (à lancer en arrière-plan) régénère la pochette et elle revient en fin de file avec la mention « refaite N/3 fois » ; au 4e refus la pochette passe en « Abandonnée ». Contrôler le rendu, les boutons tactiles et la mise à jour des compteurs.
17. Bouton « Test » (carte admin « Outils radio » de la page `/`, connecté en admin, navigateur et iPhone) : un premier appui fait tourner en boucle la playlist « Blues-rock guitare claire » (6 morceaux), le libellé devient « Arrêter le test » ; un second appui rétablit la programmation normale. La playlist est désormais en rotation normale (poids par défaut) : contrôler qu'elle passe avec les autres playlists une fois le test arrêté.
18. UI auditeur (`https://vertia-test.serenia-tech.fr/`, navigateur et iPhone, sans connexion admin) : la page n'affiche ni Suivant, ni Slow/Medium/High, ni administration, ni pub Traveling Sound ; un clic sur un pouce vote, l'autre pouce remplace le vote, un second clic sur le pouce actif le retire ; les compteurs ne montrent que le vote de l'auditeur (0 ou 1) ; le formulaire de commentaires envoie et affiche le message ; le commentaire est supprimable depuis `radio.html`. Si un favori ou l'icône du téléphone ouvre encore `/listen.html`, le recréer sur la racine.
19. iPhone (Safari, UI auditeur `/`), zone « Plugins » sous le lecteur : les cartes « Choisir mes styles » sont repliées au chargement, se déplient et se replient d'un appui (zone tactile confortable, flèche qui pivote, aucun débordement horizontal à 375 px) ; « Choisir mes styles » fonctionne comme avant (puces, « Écouter ma sélection », retour au direct).
21. iPhone (Safari, UI auditeur `/`), plugin « Créer un morceau » : carte repliée au chargement, saisie d'une description musicale (compteur 0 / 300), « Créer le morceau » ; l'état s'affiche (position dans la file, étapes 1 à 3 : paroles, musique, finalisation) et survit à un rechargement de la page. Quand le morceau est prêt : message « Votre morceau passe juste après le morceau en cours », puis à l'antenne le jingle « Voici un morceau créé à la demande d'un auditeur » suivi du morceau, entendus sur un second appareil en direct. En lecture personnelle (Précédent, Suivant ou styles) sur un autre appareil : le jingle passe une fois avant le morceau suivant, suivi du morceau créé. Écouter le résultat (voix, paroles en français, aucun nom d'artiste) et contrôler l'écran verrouillé pendant l'attente.
22. iPhone (Safari, `https://vertia-test.serenia-tech.fr/`), trois parcours de connexion par le cadenas en haut à droite : (a) sans connexion : profil classique, un seul plugin « Choisir mes styles », ni lien Traveling Sound, ni pub Traveling Sound, ni message « Salut Olive », aucun jingle Traveling Sound audible (le morceau ne baisse pas de volume à ce moment-là) ; (b) connexion `Olive` / `Olive` (essayer aussi `olive` en minuscules, et un mauvais mot de passe qui doit être refusé) : retour sur la page avec les deux plugins, le lien Traveling Sound en bas, les pubs Traveling Sound et « Salut Olive », les jingles Traveling Sound audibles avec baisse du morceau ; le cadenas indique « Déconnexion (Olive) » et `/radio.html` renvoie à la connexion ; (c) connexion admin : tous les plugins, lien partenaire, barre « Voir comme » sous le titre (choisir « Classique » puis « Traveling Sound » : la page se recharge avec le profil choisi, le choix reste mémorisé) ; les cartes admin restent présentes quel que soit le profil choisi (voir 23). Après chaque parcours, « Déconnexion » ramène au profil classique. Vérifier que la radio joue toujours (lecture, Suivant personnel, Revenir au direct) et que le plugin morceau se déplie comme avant.
23. UI unique, connecté en admin (navigateur puis iPhone, `https://vertia-test.serenia-tech.fr/`) : contrôlé seulement avec une session simulée au navigateur. Vérifier : barre « Voir comme » sans liens « Écoute admin » / « Gestion » ; sous le lecteur, ⏮ ⏭ personnels et, dans un cadre en pointillés « Radio pour tous les auditeurs », « Précédent (tous) » (relance pour tous le dernier morceau passé ; si un jingle est dû, il passe avant) et « Suivant (tous) » (change le morceau pour tous, à écouter sur un second appareil) ; bouton de remise à zéro entre les pouces ; pouces multi-clics comptés dans `votes.json` (compteurs totaux) ; cartes « Admin · » repliables et mémorisées : Programmation, Dynamique (Slow/Medium/High), Outils radio (Découverte, Test, Tout déplier/plier), Texte vers jingle urgent, Tests, Pochettes, Gestion WebRadio (9 sections embarquées, hauteur ajustée, « Déconnexion » qui quitte toute la page), Suivi du travail (rafraîchi toutes les 10 s) ; aucun débordement à 375 px ; le cadenas mène à la déconnexion. `/listen.html` et `/suivi.html` ramènent à `/`. Déconnecté puis connecté en `Olive` / `Olive` : aucune carte admin, aucun bouton global.
24. Carte admin « Texte vers jingle urgent » (connecté en admin) : saisir un texte court (compteur 0 / 300) contenant « CréaZik IA WebRadio », voix « Rapide (Kokoro) », « Diffuser ce jingle » ; l'état passe de « Synthèse en cours » à « Programmé juste après le morceau en cours (durée, temps de synthèse) » en environ 1 minute ; à l'antenne (second appareil), le jingle passe juste après le morceau en cours, prononcé « Créa Zique, I A, Ouèbe Radio », et le texte affiché garde la graphie d'origine. Refaire avec « Voix CréaZik (Chatterbox) » (environ 5 minutes). Juger l'intelligibilité de Kokoro face à Chatterbox. Attention : chaque essai est une vraie annonce diffusée à tous.
25. Pub robot batteur (UI auditeur, navigateur puis iPhone, après relance du serveur) : elle apparaît dans la rotation des pubs CréaZik (une phase de pub sur huit avec le profil `classique`), animation fluide, textes lisibles et non coupés.
26. Contrôle de 2 minutes sur iPhone, par la passerelle (sans la redémarrer) :
    1. Ouvrir la passerelle comme pour OrguIA, à l'adresse `/creazik/`, puis toucher « Web radio » sur la page de choix. Attendu : la page de la radio. Si « Accès refusé » ou « Page introuvable » : s'arrêter et le signaler.
    2. Toucher le cadenas en haut à droite, saisir `admin` et le nouveau mot de passe. Attendu : retour sur la radio avec les cartes « Admin · ».
    3. Toucher lecture. Attendu : du son en moins de 10 s.
    4. Verrouiller l'écran 30 s. Attendu : le son continue.
    5. Déverrouiller, toucher un pouce, puis le cadenas pour se déconnecter. Attendu : les cartes admin disparaissent.
    Plus tard : commentaires et pubs par la même adresse.
28. Carte admin « Catalogue » (après relance du serveur radio, pas avant la démo de 20h) : le total et « 0 non classés » s'affichent ; recherche, filtre, « Voir plus » ; changer le classement d'un morceau (repère « corrigé »), puis « Automatique » le remet ; aucun débordement à 375 px.
27. Annonce avec habillage musical (POST 127.0.0.1:5011) : écouter le jingle (10 s, voix, 10 s), juger la prononciation et le mélange avec le morceau suivant lancé en fond.
29. iPhone, Coupure : lancer la radio, mode avion une vingtaine de secondes autour d'un changement de morceau ; le son reprend en une dizaine de secondes.
30. iPhone, Même contrôle écran verrouillé.
31. iPhone, Premier appui : ouvrir la page et toucher lecture une seule fois.
32. iPhone, Cadenas visible sous « Interfaces » et ouvrant la connexion (par la passerelle).
33. iPhone, Pochettes : l'image s'affiche dans la carte.
34. iPhone, Appel ou Siri pendant l'écoute : le son revient ensuite.
35. iPhone, Gestion : changer un réglage au téléphone puis un autre sur une page restée ouverte au PC ; le PC prévient, le réglage du téléphone reste.
36. iPhone, Jingles : écouter environ une heure ; aucun morceau ne revient en arrière après un jingle.

37. iPhone, Zik (par la passerelle) : l'application s'appelle CreaZik, choix Web radio / Zik, Zik ouvre directement le pattern, son audible aussi avec le bouton silencieux de l'iPhone.

38. iPhone, Zik patterns : programmer des pas, jouer en changeant le BPM, enregistrer sous un nom avec REC, fermer Safari, rouvrir, recharger le pattern, le supprimer ; clavier sans zoom.

39. iPhone, Zik Kick : entendre le kick au haut-parleur et au casque, ses trois réglages, un pattern kick + caisse claire enregistré puis rechargé.

40. Zik, onglet Patterns : appui long sur le nom d'un instrument (iPhone) et clic droit (PC) ouvrent les réglages du son, sans sélection de texte ni menu du navigateur ; « Fermer » revient au pattern.

41. iPhone, Zik Patterns : bouton play/stop, curseurs du Mixer (volume de chaque piste pendant la lecture), fenêtre Charger / Sav (REC, chargement, clavier), curseur BPM compact utilisable au doigt.

42. iPhone, Zik fenêtre Réglages : tourner chaque bouton au doigt (3 positions) et le toucher pour passer à la suivante, sans que la page bouge.

43. iPhone, Zik Hi-hat et Cymbale : écoute au haut-parleur et au casque, les trois réglages de chacun, lecture d'un pattern à quatre pistes, pas de coupure ni saturation.

44. iPhone, Zik : menu en haut (play, Pattern, Mixer, Charger / Sav, Effacer, BPM) ; bouton BPM qui affiche le réglage de tempo ; dossiers « Mes créations » et « Créations IA » ; patterns de 32 pas lisibles et cases touchables.

45. iPhone, Zik Playlist : choisir un rythme dans « Créations IA », suivre les blocs pendant la lecture, toucher un bloc pour le modifier, déplacer, dupliquer, supprimer, « + Ajouter », juger les variations et la fin.

46. iPhone, Zik Basse : audible au haut-parleur et au casque sur les trois hauteurs, réglages de durée et de timbre, volume au Mixer, pattern avec basse enregistré puis rechargé.

47. iPhone, Zik Percussion, Nappe et raccourcis 1/1, 1/2, Ctr : écoute des deux pistes (la nappe s'arrête avec Stop), boutons de remplissage touchables sans erreur de doigt, cases encore faciles à toucher.

48. iPhone, Zik : écouter les lignes de basse des 15 rythmes (Créations IA), et vider une piste avec sa corbeille sans toucher les autres.

49. iPhone, Zik Playlist : à l'ouverture playlist vide ; Sauver puis retrouver la playlist dans « Mes créations » ; « Brouillon » après une fermeture sans sauver ; glisser un bloc au doigt pour le déplacer, sans que la page défile.

50. iPhone, Zik : pistes repliées à l'ouverture ; le chevron déplie et replie chaque piste sans confusion avec la corbeille ni le play.

51. iPhone, Zik : quitter Safari (ou recharger) avec pistes dépliées, grille, tempo et playlist en cours, puis revenir : tout est retrouvé au même endroit.

52. iPhone, Zik harmonie : charger « Hip-hop : boom bap » (Créations IA) ; juger à l'oreille la basse et la nappe qui suivent La m, Fa, Ré m, Mi m (émotion tristesse), niveau et registre de la basse au haut-parleur.

53. iPhone, Zik : patterns de 64 pas (4 lignes, cases touchables) ; dans la playlist Intro, Variation et Fin à 32 pas, Rythme à 64 ; enchaînements justes à l'oreille.

54. iPhone, Zik émotions : sur un rythme chargé, changer l'émotion dans la liste pendant la lecture ; juger à l'oreille les dix grilles d'accords, et le niveau de la nappe.

55. iPhone, Zik : écouter la percussion des 15 rythmes (recharger chaque rythme depuis « Créations IA »).

56. iPhone, Zik : pistes repliées, M coupe et S met en solo pendant la lecture ; le chevron à côté du nom déplie.

57. iPhone, Zik réglages : tourner les quatre boutons au doigt (dont Saturation) et juger à l'oreille la précision et le niveau de la saturation.

58. iPhone, Zik : icônes couper (haut-parleur barré) et solo (casque), blocs de playlist sur une ligne, bouton à gauche de lecture qui déplie ou replie tout.

59. iPhone, Zik mixeur : régler le volume de pistes sur un morceau, changer de morceau puis revenir ; les réglages du premier reviennent (aussi après rechargement de l'appli).

60. iPhone, Zik notes de basse : déplier la Basse, toucher l'icône clavier, poser des notes sur les quatre pages ; juger la taille des cases au doigt et écouter la ligne avec et sans émotion.

61. iPhone, Zik clavier de basse : déplier la Basse, icône clavier, jouer les huit touches (le premier appui doit sonner) ; activer « Écrire » et saisir une ligne, à l'arrêt puis pendant la lecture.
