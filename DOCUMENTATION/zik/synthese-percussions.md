# Synthèse des percussions (Web Audio)

Voir les conventions [S] / [A] dans `README.md`.

## Briques communes [A]

```js
function env(ctx, dest, t, peak, decay, attack = 0.001) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(dest);
  return g;
}
function osc(ctx, dest, t, type, f0, f1, sweep, dur) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sweep);
  o.connect(dest);
  o.start(t);
  o.stop(t + dur);
}
function burst(ctx, dest, t, noise, type, freq, q, dur) {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  s.connect(f).connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur);
}
```

Une rampe exponentielle ne peut pas atteindre 0 : viser 0.0001.

## Recettes publiées [S]

| Source | Instrument | Valeurs |
|---|---|---|
| https://sonoport.github.io/synthesising-sounds-webaudio.html | Kick | triangle 120 Hz + sinus 50 Hz, fréquence et gain en rampe exponentielle vers 0,001 en 0,5 s |
| idem | Snare | bruit 0,2 s, passe-haut glissant 100 -> 1000 Hz ; triangle 100 Hz |
| idem | Hi-hat | 6 carrés 40 Hz x [2, 3, 4.16, 5.43, 6.79, 8.21] ; passe-bande 10 000 Hz ; passe-haut 7000 Hz ; 0,05 s |
| https://joesul.li/van/synthesizing-hi-hats/ | Hi-hat ouvert | mêmes ratios et filtres ; gain 0,00001 -> 1 à 20 ms, 0,3 à 30 ms, 0,00001 à 300 ms |

## Fréquences TR-808 [S, de seconde main]

Page https://scrapbox.io/0b5vr/TR-808 (dit s'appuyer sur le manuel de service, non contrôlé) :

| Instrument | Sources sonores | Traitement |
|---|---|---|
| Kick | 56 Hz | chute de hauteur avec la durée |
| Snare | ~238 et ~476 Hz + bruit blanc | passe-haut sur le bruit |
| Toms L/M/H | 90 / 135 / 185 Hz | léger glissé à l'attaque, bruit rose éventuel |
| Congas L/M/H | 185 / 250 / 400 Hz | circuit des toms sans bruit rose |
| Rimshot | 455 et 1667 Hz | passe-haut |
| Claves | 2500 Hz | |
| Clap | bruit blanc | passe-bande ; enveloppe en dents de scie au début |
| Maracas | bruit blanc | passe-haut ; attaque plutôt longue |
| Cowbell | carrés 540 et 800 Hz | passe-bande |
| Hi-hat, cymbale | 6 carrés ~200-800 Hz | passe-bande puis passe-haut |

Cowbell, autres valeurs : analyse Sound On Sound 587 et 845 Hz (lu via résumé de recherche) https://www.soundonsound.com/techniques/synthesizing-cowbells-claves ; reconstruction avec passe-bande ~850 Hz, Q ~4,25 https://frisnit.com/?p=919 (idem). Circuits détaillés : https://dafx14.fau.de/papers/dafx14_kurt_james_werner_a_physically_informed,_ci.pdf (grosse caisse, non lu).

## Recettes proposées pour les instruments manquants [A]

Durées = décroissance. Gains relatifs avant bus. Tout est à régler à l'oreille.

| Instrument | Recette |
|---|---|
| Kick | sinus 4f -> f en 50-80 ms, f = 45-60 Hz, decay 0,3-0,7 s ; clic bruit passe-bas 4 kHz 20 ms |
| Kick 808 long (log drum, trap) | sinus + waveshaper doux, decay 0,8-2 s, accordable par note |
| Snare | triangle 185 et 330 Hz decay 0,1 s (0,6) + bruit passe-haut 1,8 kHz decay 0,2 s (0,8) |
| Clap | bruit passe-bande 1100 Hz Q 1,5 : 3 impulsions espacées de 10 ms puis queue 150 ms |
| Rimshot | carré 455 + triangle 1667 Hz, passe-haut 400 Hz, decay 30 ms |
| Claves | sinus 2500 Hz, decay 40 ms |
| Woodblock | sinus 900 et 1350 Hz, decay 50 ms |
| Cowbell | carrés 540 + 800 Hz, passe-bande 850 Hz Q 3, gain 1 puis 0,3 à 15 ms, decay 0,3 s |
| Toms | sinus 1,5f -> f en 60 ms (f = 90/135/185), decay 0,25-0,4 s + bruit passe-bas léger |
| Conga open | sinus 1,15f -> f en 25 ms (f = 185/250/400), decay 0,18 s |
| Conga slap | idem f plus haute, decay 60 ms + bruit passe-bande 2 kHz 20 ms |
| Conga/djembe mute | decay 50 ms, passe-bas 1 kHz |
| Djembe basse | sinus 110 -> 75 Hz, decay 0,3 s |
| Djembe slap | bruit passe-bande 3 kHz Q 1 40 ms + sinus 700 Hz |
| Surdo | sinus 90 -> 65 Hz, decay 0,5 s (ouvert) / 0,1 s (étouffé) |
| Agogo | carrés 660/990 et 880/1320 Hz, passe-bande, decay 0,15 s |
| Triangle (forro) | carrés à ratios inharmoniques, fondamentale 1,7 kHz, decay 1 s ouvert / 60 ms fermé |
| Shaker | bruit passe-bande 6 kHz Q 1, attaque 15 ms, decay 60 ms |
| Tambourin | shaker + 4 carrés inharmoniques 5-9 kHz |
| Darbuka doum | sinus 100 -> 80 Hz decay 0,25 s ; tek : bruit passe-bande 3,5 kHz 40 ms + sinus 800 Hz |
| Tabla (dha/na) | FM inharmonique (voir `synthese-basse-et-melodie.md`), avec glissé de hauteur pour la basse |
| Crash | 6-7 carrés + bruit, passe-haut 4 kHz, attaque 2 ms, decay 1,5-3 s |
| Ride | même banque, passe-bande 5 kHz Q 0,7, moins de bruit, decay 1,2 s + partiel 3 kHz pour la cloche |

Clap :

```js
function clap(ctx, bus, t, noise) {
  for (let i = 0; i < 3; i++) {
    burst(ctx, env(ctx, bus, t + i * 0.01, 0.8, 0.009), t + i * 0.01, noise, 'bandpass', 1100, 1.5, 0.01);
  }
  burst(ctx, env(ctx, bus, t + 0.03, 0.7, 0.15), t + 0.03, noise, 'bandpass', 1100, 1.5, 0.16);
}
```

## Son métallique : améliorations [A]

- Le code actuel n'utilise qu'un passe-haut. Ajouter un passe-bande (8-10 kHz) avant le passe-haut, comme dans les recettes [S].
- Carrés à haute fréquence = repliement ; acceptable ici.
- Choke : garder le gain du dernier hi-hat ouvert ; à la frappe fermée, `cancelScheduledValues(t)` puis `setTargetAtTime(0.0001, t, 0.005)`. Pour éviter un saut, préférer un gain de choke séparé en aval de l'enveloppe.
- Économie CPU : pré-calculer une fois la banque métallique avec `OfflineAudioContext` puis la rejouer en `AudioBufferSourceNode` (hauteur via `playbackRate`).

## Autres références

- Sound On Sound, série Synth Secrets (percussions, cymbales, cloches) : https://www.soundonsound.com/series/synth-secrets-sound-sound (index ; articles non lus).
