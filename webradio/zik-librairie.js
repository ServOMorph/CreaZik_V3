'use strict';

const DEFAULT_SOUND = {pitch: 1, length: 1, tone: 1, drive: 0, attack: 0, punch: 1, vibrato: 0, cutoff: 2};
const OCTAVE = ['pitch', 'Octave', ['Grave', 'Médium', 'Aiguë']];
const DRIVE = ['drive', 'Saturation'];
const BRIGHT = ['tone', 'Brillance', ['Mate', 'Naturelle', 'Brillante']];
const ATTACK = ['attack', 'Attaque', ['Vive', 'Douce', 'Lente']];
const CUTOFF = ['cutoff', 'Filtre', ['Fermé', 'Moyen', 'Ouvert']];
const KNOBS = {
  synth: [['pitch', 'Hauteur'], ['length', 'Durée'], ['tone', 'Timbre'], DRIVE],
  drum: [['pitch', 'Hauteur'], ['length', 'Durée'], BRIGHT, DRIVE],
  kick: [['pitch', 'Hauteur'], ['length', 'Durée'], ['punch', 'Punch', ['Léger', 'Naturel', 'Fort']], DRIVE],
  bass: [OCTAVE, ['length', 'Durée'], ['tone', 'Timbre', ['Fermé', 'Moyen', 'Ouvert']], DRIVE],
  keys: [OCTAVE, ['length', 'Résonance', ['Courte', 'Moyenne', 'Longue']], BRIGHT, ATTACK],
  wind: [ATTACK, ['length', 'Durée'], BRIGHT, ['vibrato', 'Vibrato', ['Aucun', 'Léger', 'Fort']]],
};
const knobsOf = kind => [...KNOBS[kind], ...[ATTACK, CUTOFF].filter(extra => !KNOBS[kind].some(knob => knob[0] === extra[0]))];
const SOUNDS = {
  kick: [
    {id: 'reel', label: 'Acoustique', kind: 'kick', gain: 0.6, files: {'kick': 0}},
    {id: 'house', label: 'House', kind: 'kick', gain: 0.61, files: {'kick-house': 0}},
    {id: '808', label: '808', kind: 'kick', gain: 1.24, files: {'kick-808': 0}},
    {id: 'boom', label: 'Boom', kind: 'kick', gain: 0.47, files: {'kick-boom': 0}},
    {id: 'techno', label: 'Techno', kind: 'kick', gain: 0.59, files: {'kick-techno': 0}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
  snare: [
    {id: 'reel', label: 'Acoustique', kind: 'drum', gain: 0.7, files: {'snare': 0}},
    {id: 'douce', label: 'Douce', kind: 'drum', gain: 1.4, files: {'snare-douce': 0}},
    {id: 'dub', label: 'Dub', kind: 'drum', gain: 0.8, files: {'snare-dub': 0}},
    {id: 'rock', label: 'Grasse', kind: 'drum', gain: 0.62, files: {'snare-rock': 0}},
    {id: 'electro', label: 'Électro', kind: 'drum', gain: 0.93, files: {'snare-electro': 0}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
  hihat: [
    {id: 'reel', label: 'Acoustique', kind: 'drum', gain: 0.7, files: {'hihat': 0, 'hihat-open': 0}},
    {id: 'zildjian', label: 'Zildjian', kind: 'drum', gain: 0.44, files: {'hihat-zildjian': 0}},
    {id: 'sec', label: 'Sec', kind: 'drum', gain: 0.34, files: {'hihat-sec': 0}},
    {id: 'pedale', label: 'Pédale', kind: 'drum', gain: 0.51, files: {'hihat-pedale': 0}},
    {id: 'electro', label: 'Électro', kind: 'drum', gain: 0.26, files: {'hihat-electro': 0}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
  cymbal: [
    {id: 'reel', label: 'Splash', kind: 'drum', gain: 1, files: {'cymbal': 0}},
    {id: 'crash', label: 'Crash', kind: 'drum', gain: 1.4, files: {'cymbal-crash': 0}},
    {id: 'douce', label: 'Douce', kind: 'drum', gain: 1.4, files: {'cymbal-douce': 0}},
    {id: 'ride', label: 'Ride', kind: 'drum', gain: 1.4, files: {'cymbal-ride': 0}},
    {id: 'electro', label: 'Électro', kind: 'drum', gain: 0.78, files: {'cymbal-electro': 0}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
  perc: [
    {id: 'reel', label: 'Tom aigu', kind: 'drum', gain: 0.5, files: {'perc': 0}},
    {id: 'tom', label: 'Tom grave', kind: 'drum', gain: 0.4, files: {'perc-tom': 0}},
    {id: 'cloche', label: 'Cloche', kind: 'drum', gain: 0.47, files: {'perc-cloche': 0}},
    {id: 'tabla-grave', label: 'Tabla grave', kind: 'drum', gain: 0.89, files: {'perc-tabla-grave': 0}},
    {id: 'tabla', label: 'Tabla aiguë', kind: 'drum', gain: 1.25, files: {'perc-tabla': 0}},
    {id: 'bois', label: 'Bois', kind: 'drum', gain: 0.95, files: {'perc-bois': 0}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
  clap: [
    {id: 'reel', label: 'Claps', kind: 'drum', gain: 1.4, files: {'clap': 0}},
    {id: 'solo', label: 'Clap seul', kind: 'drum', gain: 1.8, files: {'clap-solo': 0}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
  shaker: [
    {id: 'reel', label: 'Shaker', kind: 'drum', gain: 0.8, files: {'shaker': 0}},
    {id: 'grand', label: 'Grand shaker', kind: 'drum', gain: 1, files: {'shaker-grand': 0}},
    {id: 'tambourin', label: 'Tambourin', kind: 'drum', gain: 0.8, files: {'tambourin': 0}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
  bass: [
    {id: 'reel', label: 'Boisée', kind: 'bass', gain: 0.7, files: {'bass-c2': 65.4}},
    {id: 'dure', label: 'Dure', kind: 'bass', gain: 0.8, files: {'bass-hard': 32.7}},
    {id: 'trance', label: 'Trance', kind: 'bass', gain: 0.92, files: {'bass-trance': 65.4}},
    {id: 'voix', label: 'Voix', kind: 'bass', gain: 1.2, files: {'bass-voxy': 65.4}},
    {id: 'piano', label: 'Piano grave', kind: 'bass', gain: 0.69, files: {'piano-c1': 65.4, 'piano-g1': 98, 'piano-f2': 174.6}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
  lead: [
    {id: 'reel', label: 'Piano', kind: 'keys', gain: 0.45, files: {'piano-c4': 261.6, 'piano-g4': 392, 'piano-d5': 587.3, 'piano-a5': 880, 'piano-c6': 1046.5}},
    {id: 'harpe', label: 'Harpe', kind: 'keys', gain: 0.5, files: {'harp-c3': 130.8, 'harp-a4': 440, 'harp-c5': 523.3}},
    {id: 'marimba', label: 'Marimba', kind: 'keys', gain: 0.39, files: {'marimba-c2': 130.8, 'marimba-c4': 523.3, 'marimba-b4': 987.8, 'marimba-c6': 2093}},
    {id: 'vibraphone', label: 'Vibraphone', kind: 'keys', gain: 0.26, files: {'vibes-c3': 261.6, 'vibes-a4': 880, 'vibes-c5': 1046.5, 'vibes-e5': 1318.5}},
    {id: 'clavecin', label: 'Clavecin', kind: 'keys', gain: 0.45, files: {'clavecin-c2': 130.8, 'clavecin-c3': 261.6, 'clavecin-c4': 523.3, 'clavecin-c5': 1046.5}},
    {id: 'flute', label: 'Flûte à bec', kind: 'wind', gain: 0.28, files: {'flute-c4': 523.3, 'flute-fs4': 740, 'flute-c5': 1046.5, 'flute-e5': 1318.5}},
    {id: 'sax', label: 'Saxophone', kind: 'wind', gain: 0.32, files: {'sax-c3': 261.6, 'sax-c4': 523.3, 'sax-c5': 1046.5}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
  pad: [
    {id: 'reel', label: 'Orgue', kind: 'wind', gain: 0.1, files: {'organ-c3': 130.8, 'organ-c4': 261.6}},
    {id: 'archet', label: 'Vibraphone à l’archet', kind: 'wind', gain: 0.25, files: {'archet-a2': 220, 'archet-e3': 329.6, 'archet-d4': 587.3, 'archet-a4': 880}},
    {id: 'flute', label: 'Flûtes', kind: 'wind', gain: 0.06, files: {'flute-c4': 523.3, 'flute-fs4': 740, 'flute-c5': 1046.5, 'flute-e5': 1318.5}},
    {id: 'sax', label: 'Saxophones', kind: 'wind', gain: 0.07, files: {'sax-c3': 261.6, 'sax-c4': 523.3, 'sax-c5': 1046.5}},
    {id: 'synth', label: 'Synthé', kind: 'synth'},
  ],
};
SOUNDS.lead2 = SOUNDS.lead;
