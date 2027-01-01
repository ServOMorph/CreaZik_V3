# CreaZik_V3

WebRadio IA locale : musique générée en local avec ACE-Step 1.5, diffusée en direct à tous les auditeurs (client web pensé pour iPhone, tunnel Cloudflare).

## Stack
- Génération : ACE-Step 1.5 (RTX 4060 8 Go), voix des jingles Chatterbox multilingue, pochettes ComfyUI-Qwen.
- Radio : serveur Python (port 5010 derrière la passerelle, administration locale 5012), moteur `webradio/radio_engine.py`, audio MP3 uniquement.

## Structure
- `webradio/` : application (serveur, moteur, client, génération, playlists) ; `webradio/user.html` : interface auditeur (page d'accueil de la radio).
- `webradio/zik*`, `webradio/samples/` : studio Zik et ses sons CC0.
- `revue_ui_user/` : artefact de revue de l'interface auditeur.
- `PLAN_WEBRADIO.md`, `roadmap_webradio.md` : suivi d'exécution et phases.
- `webradio/REGLES_GENERATION_DEV.md` : règles de génération et de développement.
- `tests_manuels.md` : contrôles manuels en attente.
- `TEXTES/` : paroles classées par artiste et textes destinés à la génération musicale.

## État actuel
Radio corrigée le 2026-12-26 (15 défauts, route de saut publique supprimée) ; catalogue et classement des morceaux dans l'admin ; tâches suivies dans `roadmap_dynamique.md`.
UI unique (`webradio/user.html`) derrière la passerelle (`/creazik`) : profils et comptes, plugins auditeur (styles, création de morceau) et admin (programmation, outils, jingle texte, suivi du travail), pub animée « robot batteur », annonces externes par API locale à jeton (`webradio/annonce_api.py`). La création d'image a été retirée.
La file de morceaux d'auditeurs est en pause (`webradio/gpu_pause.flag`) pendant un entraînement GPU externe. Section « Tests » pour écouter les créations avant toute diffusion de contenu généré par l'administrateur.
Réorientation vers l'écriture humaine (`OUTILS/`, 19 versions Funky Yogi à écouter) ; Écoutes, contrôles iPhone, validation des préférences et déploiement VPS en attente.
Zik (`webradio/zik.html`) : studio de création sur téléphone (rythmes, notes, accords, mixage, morceaux écrits par l'IA, export WAV).
