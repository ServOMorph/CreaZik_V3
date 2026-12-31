'use strict';

const INSTRUMENTS = {
  snare: {
    group: 'beat',
    label: 'Caisse claire',
    params: {
      pitch: [['Grave', 140], ['Médium', 185], ['Aiguë', 260]],
      length: [['Courte', 0.11], ['Moyenne', 0.22], ['Longue', 0.45]],
      tone: [['Mate', 900], ['Claire', 1800], ['Brillante', 3800]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
  kick: {
    group: 'beat',
    label: 'Kick',
    params: {
      pitch: [['Grave', 45], ['Médium', 58], ['Aigu', 75]],
      length: [['Court', 0.18], ['Moyen', 0.35], ['Long', 0.7]],
      tone: [['Rond', 0], ['Net', 0.25], ['Claquant', 0.6]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
  hihat: {
    group: 'beat',
    label: 'Hi-hat',
    params: {
      pitch: [['Grave', 300], ['Médium', 400], ['Aigu', 540]],
      length: [['Court', 0.04], ['Moyen', 0.09], ['Ouvert', 0.3]],
      tone: [['Mat', 5000], ['Clair', 7000], ['Brillant', 9500]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
  cymbal: {
    group: 'beat',
    label: 'Cymbale',
    params: {
      pitch: [['Grave', 210], ['Médium', 300], ['Aiguë', 420]],
      length: [['Courte', 0.8], ['Moyenne', 1.5], ['Longue', 2.8]],
      tone: [['Mate', 2500], ['Claire', 4500], ['Brillante', 7000]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
  bass: {
    label: 'Basse',
    params: {
      pitch: [['Grave', 55], ['Médium', 73.4], ['Aiguë', 98]],
      length: [['Courte', 0.15], ['Moyenne', 0.3], ['Longue', 0.6]],
      tone: [['Ronde', 250], ['Chaude', 700], ['Mordante', 1800]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
  perc: {
    group: 'beat',
    label: 'Percussion',
    params: {
      pitch: [['Grave', 180], ['Médium', 260], ['Aiguë', 370]],
      length: [['Courte', 0.1], ['Moyenne', 0.2], ['Longue', 0.38]],
      tone: [['Douce', 0.05], ['Sèche', 0.25], ['Claquée', 0.7]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
  clap: {
    group: 'beat',
    label: 'Clap',
    params: {
      pitch: [['Grave', 800], ['Médium', 1200], ['Aigu', 1800]],
      length: [['Court', 0.08], ['Moyen', 0.18], ['Long', 0.35]],
      tone: [['Large', 0.7], ['Net', 1.5], ['Serré', 3]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
  shaker: {
    group: 'beat',
    label: 'Shaker',
    params: {
      pitch: [['Grave', 4000], ['Médium', 6000], ['Aigu', 8500]],
      length: [['Court', 0.05], ['Moyen', 0.1], ['Long', 0.22]],
      tone: [['Doux', 0.6], ['Clair', 1.2], ['Brillant', 2.5]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
  pad: {
    label: 'Nappe',
    params: {
      pitch: [['Grave', 110], ['Médium', 146.8], ['Aiguë', 196]],
      length: [['Courte', 1.2], ['Moyenne', 2.5], ['Longue', 5]],
      tone: [['Douce', 600], ['Chaude', 1200], ['Brillante', 2800]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
  lead: {
    label: 'Mélodie',
    params: {
      pitch: [['Grave', 146.8], ['Médium', 293.7], ['Aiguë', 587.3]],
      length: [['Courte', 0.12], ['Moyenne', 0.28], ['Longue', 0.7]],
      tone: [['Douce', 900], ['Claire', 2200], ['Brillante', 5000]],
      drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
    },
  },
};
INSTRUMENTS.lead2 = {...INSTRUMENTS.lead, label: 'Mélodie 2'};
const NAMES = Object.keys(INSTRUMENTS);
const GROUPS = {beat: 'Beat'};
const CHANNELS = [...NAMES, ...Object.keys(GROUPS)];
const members = group => NAMES.filter(name => INSTRUMENTS[name].group === group);
const MELODIC = ['bass', 'lead', 'lead2'];
const HOLDS = [0, 2, 4, 8, 16];
const REPEATS = [1, 2, 3, 4, 8];
const CHORD_CHOICES = {
  major: ['I', 'ii', 'iii', 'IV', 'iv', 'V', 'vi', 'bIII', 'bVI', 'bVII'],
  minor: ['i', 'bII', 'III', 'iv', 'IV', 'v', 'V', 'VI', 'VII'],
};
const $ = id => document.getElementById(id);
const SCALES = {major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10]};
const NUMERALS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];
const NOTE_NAMES = ['do', 'do#', 'ré', 'mib', 'mi', 'fa', 'fa#', 'sol', 'lab', 'la', 'sib', 'si'];

const EMOTIONS = {
  'Joie': [0, 'major', ['I', 'V', 'vi', 'IV']],
  'Tristesse': [9, 'minor', ['i', 'VI', 'iv', 'v']],
  'Colère': [4, 'minor', ['i', 'bVI', 'bVII', 'i']],
  'Peur': [2, 'minor', ['i', 'bII', 'V', 'i']],
  'Tendresse': [5, 'major', ['I', 'IV', 'I', 'V']],
  'Sérénité': [7, 'major', ['I', 'iii', 'IV', 'I']],
  'Nostalgie': [3, 'major', ['I', 'vi', 'ii', 'V']],
  'Espoir': [2, 'major', ['IV', 'V', 'iii', 'vi']],
  'Mystère': [11, 'minor', ['i', 'bII', 'i', 'bVII']],
  'Triomphe': [10, 'major', ['I', 'bVI', 'bVII', 'I']],
};

function harmonyOf(emotion) {
  const [tonic, mode, chords] = EMOTIONS[emotion];
  return {tonic, mode, emotion, chords: chords.map((name, i) => [i * 16, name])};
}

function addPad(block) {
  if (block.grid.pad.some(Boolean)) return;
  for (let i = 0; i < (block.length || STEPS); i += 16) block.grid.pad[i] = true;
}

function chordAt(harmony, step) {
  let numeral = null;
  for (const [start, name] of harmony.chords) if (start <= step) numeral = name;
  if (!numeral) return null;
  const flat = numeral.startsWith('b');
  const roman = flat ? numeral.slice(1) : numeral;
  const degree = NUMERALS.indexOf(roman.toLowerCase());
  const offset = flat ? SCALES.major[degree] - 1 : SCALES[harmony.mode][degree];
  return {root: (harmony.tonic + offset) % 12, third: roman === roman.toUpperCase() ? 4 : 3};
}

function rootFrequency(chord, lowest) {
  const midi = lowest + (chord.root - lowest % 12 + 12) % 12;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function interval(chord, note) {
  const degree = Number.isInteger(note) ? note : 1;
  const semitones = [0, 2, chord ? chord.third : 3, 5, 7, 9, 10, 12][degree - 1];
  return Math.pow(2, semitones / 12);
}

const STEPS = 64;
const SHORT = 32;
const blockOf = (label, grid, length, repeat) => ({label, grid, ...(length === SHORT && {length}), ...(repeat > 1 && REPEATS.includes(repeat) && {repeat})});
const STORE = 'zik.patterns';
const PRESETS = [
  {name: 'Techno', melody: ['..5...8...5...3.', '..5...8..7.5.3..'], bpm: 128, steps: {kick: [0, 4, 8, 12], snare: [4, 12], hihat: [2, 6, 10, 14], bass: [2, 6, 10, 14], perc: [3, 11]}, next: {kick: [0, 4, 8, 12, 14], snare: [4, 12, 14, 15], hihat: [2, 6, 7, 10, 14, 15], cymbal: [8], bass: [2, 3, 6, 10, 14, 15], perc: [3, 7, 11, 14]}},
  {name: 'Funk', melody: ['1..3.5....7.8...', '8..7.5..3..5.1..'], bpm: 100, steps: {kick: [0, 6, 8, 11], snare: [4, 7, 12, 15], hihat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], cymbal: [0], bass: [0, 3, 6, 10, 11, 14], perc: [2, 5, 10, 13]}, next: {kick: [0, 3, 6, 10, 11], snare: [4, 7, 9, 12, 13, 15], hihat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14], cymbal: [14], bass: [0, 2, 6, 10, 13, 14], perc: [2, 5, 9, 10, 13, 14]}},
  {name: 'Cuba : clave son', melody: ['8..5..3...5.8...', '7..5..4...3.1...'], bpm: 100, steps: {kick: [3, 11], snare: [0, 3, 6, 10, 12], hihat: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15], bass: [3, 6, 12], perc: [6, 7, 14, 15]}, next: {kick: [3, 7, 11, 14], hihat: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 13, 14, 15], bass: [3, 6, 11, 12], perc: [6, 7, 11, 14, 15]}},
  {name: 'Brésil : samba', melody: ['5.6.8..5..6.5.3.', '3.5.6..8..7.5...'], bpm: 105, steps: {kick: [0, 3, 4, 7, 8, 11, 12, 15], snare: [2, 4, 7, 9, 11, 14], hihat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], bass: [0, 4, 6, 8, 12, 14], perc: [0, 3, 6, 8, 11, 14]}, next: {kick: [0, 3, 4, 8, 11, 12, 14, 15], snare: [2, 4, 7, 9, 11, 13, 14, 15], bass: [0, 3, 4, 8, 11, 12, 14], perc: [0, 2, 3, 6, 8, 10, 11, 14]}},
  {name: 'Jamaïque : one drop', melody: ['....5...3.5.....', '....8...7.5...3.'], bpm: 75, steps: {kick: [8], snare: [8], hihat: [0, 2, 4, 6, 8, 10, 12, 14], bass: [0, 3, 4, 10, 12], perc: [3, 11]}, next: {kick: [8, 11], snare: [8, 13, 14], hihat: [0, 2, 4, 6, 7, 8, 10, 12, 15], bass: [0, 3, 6, 10, 12, 14], perc: [3, 11, 13, 14]}},
  {name: 'Rock', melody: ['1...3...5.5.4...', '5...7...8.7.5...'], bpm: 115, steps: {kick: [0, 8, 10], snare: [4, 12], hihat: [0, 2, 4, 6, 8, 10, 12, 14], cymbal: [0], bass: [0, 2, 4, 6, 8, 10, 12, 14], perc: [6, 14]}, next: {kick: [0, 3, 8, 10, 11], snare: [4, 12, 14, 15], cymbal: [], bass: [0, 2, 3, 6, 8, 10, 11, 14], perc: [6, 14, 15]}},
  {name: 'Disco', melody: ['..8.8...7...5...', '..8.8...7.5.3.5.'], bpm: 118, steps: {kick: [0, 4, 8, 12], snare: [4, 12], hihat: [2, 3, 6, 7, 10, 11, 14, 15], bass: [0, 2, 4, 6, 7, 8, 10, 12, 14, 15], perc: [3, 6, 11, 14]}, next: {kick: [0, 4, 8, 12, 15], snare: [4, 12, 13, 15], cymbal: [14], bass: [0, 2, 4, 6, 7, 8, 10, 11, 12, 14], perc: [3, 6, 9, 11, 14]}},
  {name: 'Hip-hop : boom bap', melody: ['5.....3.1.......', '5.....7.8...5.3.'], bpm: 90, harmony: {tonic: 9, mode: 'minor', emotion: 'Tristesse', chords: [[0, 'i'], [16, 'VI'], [32, 'iv'], [48, 'v']]}, steps: {kick: [0, 7, 8, 10], snare: [4, 12], hihat: [0, 2, 4, 6, 8, 10, 12, 14], bass: [0, 7, 10, 11], pad: [0], perc: [3, 14]}, next: {kick: [0, 3, 7, 10, 11], snare: [4, 12, 15], hihat: [0, 2, 4, 6, 8, 10, 11, 12, 14], bass: [0, 3, 7, 10, 14], perc: [3, 11, 14]}},
  {name: 'Trap', melody: ['8..........7.5..', '8.......3..5....'], bpm: 140, steps: {kick: [0, 3, 10, 11], snare: [8], hihat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], bass: [0, 3, 10], perc: [6, 13]}, next: {kick: [0, 3, 6, 11, 14], snare: [8, 14], hihat: [0, 2, 4, 5, 6, 8, 10, 11, 12, 13, 14, 15], bass: [0, 3, 6, 11, 14], perc: [6, 13, 15]}},
  {name: 'Drum and bass', melody: ['5.......8...7...', '5.......3...4...'], bpm: 170, steps: {kick: [0, 10], snare: [4, 12], hihat: [0, 2, 4, 6, 8, 10, 12, 14], bass: [0, 6, 10], perc: [3, 7, 11]}, next: {kick: [0, 2, 10, 11], snare: [4, 7, 9, 12, 15], hihat: [0, 2, 4, 6, 8, 10, 12, 13, 14, 15], bass: [0, 2, 7, 10, 14], perc: [3, 7, 11, 14]}},
  {name: 'Porto Rico : reggaeton', melody: ['5..5..3.5..8....', '5..5..3.7..5....'], bpm: 95, steps: {kick: [0, 4, 8, 12], snare: [3, 6, 11, 14], hihat: [0, 2, 4, 6, 8, 10, 12, 14], bass: [0, 3, 6, 8, 11, 14], perc: [2, 7, 10, 15]}, next: {kick: [0, 4, 8, 12, 14], snare: [3, 6, 11, 13, 14, 15], cymbal: [0], bass: [0, 3, 6, 8, 11, 12, 14], perc: [2, 7, 10, 13, 15]}},
  {name: 'Nigeria : afrobeat', melody: ['.5.7..8..7.5..3.', '.5.7..8..5.3..1.'], bpm: 108, steps: {kick: [0, 6, 10], snare: [3, 7, 12, 14], hihat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], bass: [0, 2, 5, 8, 10, 13], perc: [2, 5, 8, 11, 13]}, next: {kick: [0, 3, 6, 10, 13], snare: [3, 7, 10, 12, 14], cymbal: [15], bass: [0, 2, 5, 8, 11, 13, 14], perc: [2, 5, 8, 11, 13, 15]}},
  {name: 'Colombie : cumbia', melody: ['1.3.5.3.6.5.3.1.', '5.6.8.6.5.3.2.1.'], bpm: 92, steps: {kick: [0, 8], snare: [4, 12], hihat: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15], bass: [0, 4, 6, 8, 12, 14], perc: [2, 3, 6, 7, 10, 11, 14, 15]}, next: {kick: [0, 6, 8, 14], snare: [4, 10, 12, 14, 15], bass: [0, 4, 6, 8, 10, 12, 14], perc: [2, 3, 6, 7, 10, 11, 13, 14, 15]}},
  {name: 'Brésil : bossa nova', melody: ['5..7..6...5..3..', '4..6..5...3..2..'], bpm: 125, steps: {kick: [0, 3, 4, 7, 8, 11, 12, 15], snare: [0, 3, 6, 10, 13], hihat: [0, 2, 4, 6, 8, 10, 12, 14], bass: [0, 6, 8, 14], perc: [2, 5, 9, 12]}, next: {snare: [2, 5, 8, 11, 14], hihat: [0, 2, 4, 6, 8, 10, 12, 14, 15], bass: [0, 6, 8, 12, 14], perc: [2, 5, 9, 12, 14]}},
  {name: 'Nouvelle-Orléans : second line', melody: ['1.3.4.5...8..6..', '8.7.6.5...3..1..'], bpm: 96, steps: {kick: [0, 3, 6, 10, 12], snare: [2, 4, 7, 9, 11, 14, 15], hihat: [4, 12], cymbal: [0], bass: [0, 4, 6, 8, 10, 12], perc: [3, 6, 10, 13]}, next: {kick: [0, 3, 6, 8, 10, 14], snare: [2, 4, 7, 9, 10, 11, 13, 14, 15], hihat: [4, 12, 14], cymbal: [], bass: [0, 3, 4, 8, 10, 12, 14], perc: [3, 6, 10, 12, 13, 15]}},
];

function fullSteps(preset) {
  return Object.fromEntries(NAMES.map(name => {
    const first = preset.steps[name] || [];
    const second = preset.next[name] || first;
    const half = [...first, ...second.map(i => i + 16)];
    const full = [...half, ...half.map(i => i + 32)];
    if (name === 'snare' && half.length) full.push(63);
    return [name, full];
  }));
}

const SONG_STORE = 'zik.playlist';
const LIST_STORE = 'zik.playlists';
const MIX_STORE = 'zik.mixes';
const DRAFT = 'Brouillon';
const SESSION_STORE = 'zik.session';

function stepValue(name, steps, i) {
  const value = steps[i % (steps.length <= 16 ? 16 : steps.length <= 32 ? 32 : STEPS)];
  if (Number.isInteger(value) && value > 10) {
    const melodic = MELODIC.includes(name);
    const degree = degreeOf(value);
    return degree >= 1 && degree <= (melodic ? 8 : 1) && levelOf(value) <= 2
      && (melodic ? HOLDS : [0]).includes(holdOf(value)) ? value : false;
  }
  if (MELODIC.includes(name) && Number.isInteger(value) && value >= 2 && value <= 8) return value;
  return value === true;
}

const degreeOf = value => Number.isInteger(value) ? value % 10 : 1;
const levelOf = value => Number.isInteger(value) ? Math.floor(value / 10) % 10 : 0;
const holdOf = value => Number.isInteger(value) ? Math.floor(value / 100) : 0;
const noteValue = (degree, level, hold = 0) => hold || level ? hold * 100 + level * 10 + degree : degree > 1 ? degree : true;
const nextLevel = value => noteValue(value ? degreeOf(value) : 1, value ? [2, 0, 1][levelOf(value)] : 2, value ? holdOf(value) : 0);

function copy(grid) {
  return Object.fromEntries(NAMES.map(name => [name, Array.from({length: STEPS}, (_, i) => Boolean(grid[name]) && stepValue(name, grid[name], i))]));
}

function toGrid(steps) {
  return Object.fromEntries(NAMES.map(name => [name, Array.from({length: STEPS}, (_, i) =>
    name === 'lead' ? (steps.lead && steps.lead[i]) || false : (steps[name] || []).includes(i))]));
}

function presetSong(preset) {
  const tune = preset.melody.join('');
  const lead = Array.from({length: STEPS}, (_, i) => {
    const degree = Number(tune[i % tune.length]);
    return degree > 1 ? degree : degree === 1;
  });
  const base = {...fullSteps(preset), lead};
  const {kick, snare, hihat, cymbal, bass, pad, perc} = base;
  const first = list => list.filter(i => i < 16);
  const short = list => list.filter(i => i < SHORT);
  const beats = every => Array.from({length: SHORT / every}, (_, i) => i * every);
  const intro = {perc: short(perc), pad: short(pad), kick: beats(8), hihat: hihat.length ? short(hihat) : beats(4)};
  const variation = {lead: lead.slice(0, SHORT), perc: short(perc), pad: short(pad), kick: [...short(kick), 30], snare: [...short(snare), 26, 29, 31], hihat: short(hihat), cymbal: [...short(cymbal), 16], bass: [...short(bass), 30]};
  const end = {lead: lead.slice(0, 16), perc: first(perc), pad: first(pad), kick: [...first(kick), 16], snare: first(snare), hihat: first(hihat), cymbal: [16], bass: [...first(bass), 16]};
  const parts = [['Intro', intro], ['Rythme', base], ['Variation', variation], ['Rythme', base], ['Fin', end]];
  const song = {title: preset.name, blocks: parts.map(([label, steps]) => blockOf(label, toGrid(steps), label === 'Rythme' ? STEPS : SHORT))};
  if (preset.harmony) song.harmony = preset.harmony;
  return song;
}

function persist() {
  try {
    if (playlist) localStorage.setItem(SONG_STORE, JSON.stringify(snapshot(playlist)));
    else localStorage.removeItem(SONG_STORE);
  } catch (e) {
    $('songMessage').textContent = 'Playlist non enregistrée sur ce téléphone.';
  }
}

function readMixes() {
  try {
    return JSON.parse(localStorage.getItem(MIX_STORE) || '{}');
  } catch (e) {
    return {};
  }
}

function saveMix() {
  if (!playlist) return;
  persist();
  try {
    if (playlist.saved) {
      const entry = readPlaylists().find(p => p.title === playlist.saved);
      if (entry) upsertPlaylist({...entry, volumes: {...volumes}});
    } else if ([...PRESETS.map(p => p.name), ...AI_SONGS.map(s => s.title)].includes(playlist.title)) {
      localStorage.setItem(MIX_STORE, JSON.stringify({...readMixes(), [playlist.title]: volumes}));
    }
  } catch (e) {
    $('songMessage').textContent = 'Mixage non enregistré sur ce téléphone.';
  }
}

function snapshot(list) {
  return {...list, bpm: Number(slider.value), swing: Number($('swing').value), settings, volumes};
}

function parsePlaylist(stored) {
  if (!stored || typeof stored.title !== 'string' || !Array.isArray(stored.blocks)) return null;
  return {...stored, blocks: stored.blocks.filter(b => b && b.grid).map(b => blockOf(String(b.label), copy(b.grid), b.length, b.repeat))};
}

function readPlaylists() {
  return JSON.parse(localStorage.getItem(LIST_STORE) || '[]').map(parsePlaylist).filter(Boolean);
}

function upsertPlaylist(entry) {
  const list = readPlaylists();
  const index = list.findIndex(p => p.title === entry.title);
  if (index >= 0) list[index] = entry;
  else list.push(entry);
  localStorage.setItem(LIST_STORE, JSON.stringify(list));
}

function freeName(base) {
  let titles = [];
  try {
    titles = readPlaylists().map(p => p.title);
  } catch (e) {
    titles = [];
  }
  if (base && !titles.includes(base)) return base;
  let number = base ? 2 : 1;
  while (titles.includes((base || 'Playlist') + ' ' + number)) number++;
  return (base || 'Playlist') + ' ' + number;
}

function blank() {
  return {title: freeName(''), blocks: []};
}

function keepDraft(current) {
  if (!current || !current.blocks.length) return true;
  const content = JSON.stringify(current.blocks);
  const mood = harmony => harmony && harmony.emotion ? harmony.emotion + JSON.stringify(harmony.chords) : '';
  const preset = PRESETS.find(p => p.name === current.title);
  const written = AI_SONGS.find(s => s.title === current.title);
  if (written && JSON.stringify(aiPlaylist(written).blocks) === content) return true;
  const silent = blocks => JSON.stringify(blocks.map(b => ({...b, grid: {...b.grid, lead: null}})));
  const noLead = current.blocks.every(b => !b.grid.lead.some(Boolean));
  if (preset && mood(preset.harmony) === mood(current.harmony)) {
    const blocks = presetSong(preset).blocks;
    if (JSON.stringify(blocks) === content || (noLead && silent(blocks) === silent(current.blocks))) return true;
  }
  try {
    const saved = readPlaylists().find(p => p.title === current.saved);
    if (saved && mood(saved.harmony) === mood(current.harmony) && JSON.stringify(saved.blocks) === content) return true;
    const {saved: _, ...rest} = current;
    upsertPlaylist({...rest, title: DRAFT, volumes: {...volumes}});
    return true;
  } catch (e) {
    return false;
  }
}

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function parseHarmony(harmony) {
  const valid = isObject(harmony) && Object.hasOwn(EMOTIONS, harmony.emotion) && Object.hasOwn(SCALES, harmony.mode)
    && Number.isInteger(harmony.tonic) && harmony.tonic >= 0 && harmony.tonic < 12
    && Array.isArray(harmony.chords) && harmony.chords.every(chord => Array.isArray(chord)
      && Number.isInteger(chord[0]) && /^b?(i|ii|iii|iv|v|vi|vii)$/i.test(chord[1]));
  return valid ? {tonic: harmony.tonic, mode: harmony.mode, emotion: harmony.emotion, chords: harmony.chords} : null;
}

function addSounds(target, source, sounds) {
  if (Number.isFinite(source.bpm)) target.bpm = source.bpm;
  if (Number.isFinite(source.swing)) target.swing = source.swing;
  if (isObject(sounds) && Object.values(sounds).every(value => value === undefined || isObject(value))) target.settings = sounds;
  if (isObject(source.volumes)) target.volumes = source.volumes;
  return target;
}

function cleanPlaylist(raw) {
  const entry = isObject(raw) ? parsePlaylist(raw) : null;
  if (!entry || !entry.title.trim()) return null;
  const clean = {title: entry.title.trim(), blocks: entry.blocks};
  const harmony = parseHarmony(raw.harmony);
  if (harmony) clean.harmony = harmony;
  return addSounds(clean, raw, raw.settings);
}

function cleanPattern(raw) {
  if (!isObject(raw) || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  const grid = isObject(raw.tracks) ? raw.tracks : Array.isArray(raw.steps) ? {snare: raw.steps} : null;
  if (!grid) return null;
  return addSounds({name: raw.name.trim(), tracks: copy(grid)}, raw, raw.tracks ? raw.settings : {snare: raw.settings});
}

function merge(existing, incoming, key, clean) {
  let added = 0;
  const content = item => JSON.stringify({...clean(item), [key]: ''});
  for (const item of incoming.map(clean).filter(Boolean)) {
    const base = item[key];
    const known = existing.some(other => (other[key] === base
      || (other[key].startsWith(base + ' ') && /^\d+$/.test(other[key].slice(base.length + 1))))
      && content(other) === content(item));
    if (known) continue;
    let name = base;
    for (let number = 2; existing.some(other => other[key] === name); number++) name = base + ' ' + number;
    existing.push({...item, [key]: name});
    added++;
  }
  return added;
}

function exportData() {
  return {app: 'zik', version: 1, playlists: readPlaylists(), patterns: readPatterns(), sounds: readSounds(), kits: readKits()};
}

function importData(text) {
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (e) {
    data = null;
  }
  if (!isObject(data) || data.app !== 'zik' || !Array.isArray(data.playlists) || !Array.isArray(data.patterns)) return null;
  const playlists = readPlaylists(), patterns = readPatterns(), kits = readKits();
  const incoming = Array.isArray(data.sounds) ? data.sounds.map(cleanSound).filter(Boolean) : [];
  let sounds = readSounds(), newSounds = 0;
  for (const instrument of NAMES) {
    const own = sounds.filter(s => s.instrument === instrument);
    newSounds += merge(own, incoming.filter(s => s.instrument === instrument), 'name', cleanSound);
    sounds = [...sounds.filter(s => s.instrument !== instrument), ...own];
  }
  const added = {
    playlists: merge(playlists, data.playlists, 'title', cleanPlaylist),
    patterns: merge(patterns, data.patterns, 'name', cleanPattern),
    sounds: newSounds,
    kits: merge(kits, Array.isArray(data.kits) ? data.kits : [], 'name', cleanKit),
  };
  writeSounds(sounds);
  writeKits(kits);
  localStorage.setItem(LIST_STORE, JSON.stringify(playlists));
  writePatterns(patterns);
  return added;
}

const SOUND_STORE = 'zik.sounds';
const KIT_STORE = 'zik.kits';

function cleanSettings(name, stored) {
  const known = SOUNDS[name].some(sound => sound.id === stored.sound);
  const clean = {sound: known ? stored.sound : stored.synth === 1 ? 'synth' : 'reel'};
  for (const param of Object.keys(DEFAULT_SOUND)) {
    const position = stored[param];
    clean[param] = Number.isFinite(position) ? Math.min(2, Math.max(0, position)) : DEFAULT_SOUND[param];
  }
  return clean;
}

function cleanSound(raw) {
  if (!isObject(raw) || typeof raw.name !== 'string' || !raw.name.trim() || !NAMES.includes(raw.instrument) || !isObject(raw.settings)) return null;
  return {instrument: raw.instrument, name: raw.name.trim(), settings: cleanSettings(raw.instrument, raw.settings)};
}

function cleanKit(raw) {
  if (!isObject(raw) || typeof raw.name !== 'string' || !raw.name.trim() || !isObject(raw.settings)) return null;
  const kept = NAMES.filter(name => isObject(raw.settings[name]));
  return {name: raw.name.trim(), settings: Object.fromEntries(kept.map(name => [name, cleanSettings(name, raw.settings[name])]))};
}

const readStore = (key, clean) => JSON.parse(localStorage.getItem(key) || '[]').map(clean).filter(Boolean);
const readSounds = () => readStore(SOUND_STORE, cleanSound);
const readKits = () => readStore(KIT_STORE, cleanKit);
const writeSounds = list => localStorage.setItem(SOUND_STORE, JSON.stringify(list));
const writeKits = list => localStorage.setItem(KIT_STORE, JSON.stringify(list));

function readPatterns() {
  const list = JSON.parse(localStorage.getItem(STORE) || '[]');
  return list.filter(p => p && typeof p.name === 'string' && (p.tracks || Array.isArray(p.steps)));
}

function writePatterns(list) {
  localStorage.setItem(STORE, JSON.stringify(list));
}
