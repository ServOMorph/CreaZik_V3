'use strict';

const AI_SONGS = [
  {
    title: 'Lumière de fin de jour', bpm: 82, swing: 35, emotion: 'Nostalgie',
    sounds: {kick: ['boom'], snare: ['douce'], hihat: ['sec', {cutoff: 1}], bass: ['reel'], pad: ['archet', {attack: 1}], lead: ['vibraphone', {length: 2}], lead2: ['harpe'], shaker: ['reel'], cymbal: ['douce']},
    volumes: {hihat: 60, shaker: 45, pad: 80, lead2: 70},
    fx: {pad: {reverb: 55}, lead: {reverb: 35, echo: 25, pan: -20}, lead2: {reverb: 40, pan: 35}, snare: {reverb: 20}, shaker: {pan: 40}, hihat: {pan: -30}},
    parts: {
      intro: {pad: 'x...............', lead: ['5---....3---....', '6---....5-------']},
      couplet: {
        kick: ['x......o..x.....', 'x......o..x...o.'], snare: '....x.......x...', hihat: 'x.o.x.o.x.o.x.o.',
        bass: ['1-----.1..5-....', '1-----.1..3-5-..'], pad: 'x...............',
        lead: ['5---3---1-......', '6---5---3-......', '4---6---8---6-..', '5-------2---....'],
      },
      refrain: {
        kick: 'x..o....x.x.....', snare: '....X.......X..o', hihat: 'x.o.x.oox.o.x.oo', shaker: '..x...x...x...x.',
        bass: ['1--.1.5-1--.8-5-', '1--.1.5-1--.3-5-'], pad: 'x...............',
        lead: ['8-6-5---3-5-6---', '8-6-5---6-8-5---', '6-8-6---4-6-4---', '5-4-2---5-------'],
        lead2: ['....3.......5...', '....5.......3...'],
      },
      fin: {kick: ['x...............', '................'], cymbal: ['X...............', '................'], pad: ['x...............', '................'], bass: ['1---------------', '................'], lead: ['5-3-............', '1-------........']},
    },
    structure: [['Intro', 'intro', 32], ['Rythme', 'couplet'], ['Variation 1', 'refrain'], ['Variation 2', 'couplet'], ['Variation 3', 'refrain', 64, 2], ['Fin', 'fin', 32]],
  },
  {
    title: 'Soleil au balcon', bpm: 122, swing: 10, emotion: 'Joie',
    sounds: {kick: ['house'], snare: ['electro'], hihat: ['zildjian'], clap: ['reel'], bass: ['dure'], pad: ['reel'], lead: ['marimba'], lead2: ['sax'], shaker: ['tambourin'], cymbal: ['crash'], perc: ['cloche']},
    volumes: {hihat: 65, pad: 65, shaker: 45, perc: 40, cymbal: 70},
    fx: {lead: {reverb: 20, echo: 30, pan: 25}, lead2: {reverb: 30, pan: -25}, clap: {reverb: 25}, pad: {reverb: 30}, perc: {pan: -45}, shaker: {pan: 40}},
    parts: {
      intro: {kick: 'x...x...x...x...', hihat: '..x...x...x...x.', lead: ['1.3.5...3.5.8...', '5.3.1...3.5.....']},
      groove: {
        kick: 'x...x...x...x...', clap: '....x.......x...', hihat: '..x...x...x...xo', shaker: 'o.x.o.x.o.x.o.x.',
        bass: ['..1-..1-..1-.51.', '..1-..1-..1-.83.'], pad: 'x...............',
        lead: ['1.3.5.3.8..5.3..', '5.3.5.8..7.5....', '8..8.7.5..3.5...', '1.3.5.6.8.......'],
      },
      pic: {
        kick: 'x...x...x...x...', clap: '....X.......X..o', hihat: 'xox.xox.xox.xoxx', shaker: 'x.x.x.x.x.x.x.x.', perc: '...x..x....x..x.',
        bass: ['..1-..1-.1.8..51', '..1-..1-.1.8.35.'], pad: 'x.......x.......',
        lead: ['8.8.6.5.8.8.6.5.', '7.7.5.2.7.7.5.2.', '8.8.6.5.3.5.6.8.', '6.6.4.1.4.6.8...'],
        lead2: ['5-------3---5---', '5-------2---3---'],
      },
      pont: {hihat: '..o...o...o...o.', snare: ['................', '........o.o.xxXX'], bass: '1-------5-------', pad: 'x...............', lead2: ['3---5---8-------', '6---5---3-------', '3---5---8---7---', '6-------5-------']},
      fin: {kick: ['x...x...x...x...', 'x...............'], cymbal: ['................', 'X...............'], clap: ['....x.......x...', '................'], bass: ['1-..1-..1-..5-..', '1-------........'], lead: ['8.5.3.5.8.......', '1-------........']},
    },
    structure: [['Intro', 'intro', 32], ['Rythme', 'groove'], ['Variation 1', 'pic'], ['Variation 2', 'pont'], ['Variation 3', 'pic', 64, 2], ['Fin', 'fin', 32]],
  },
  {
    title: 'La porte entrouverte', bpm: 140, swing: 0, emotion: 'Mystère',
    sounds: {kick: ['808', {length: 2}], snare: ['dub'], hihat: ['electro'], perc: ['tabla-grave'], bass: ['trance'], pad: ['flute', {attack: 1}], lead: ['clavecin'], lead2: ['flute', {vibrato: 2}], cymbal: ['ride']},
    volumes: {hihat: 55, pad: 75, lead: 75, cymbal: 55},
    fx: {pad: {reverb: 70}, lead: {reverb: 30, echo: 45, pan: -30}, lead2: {reverb: 60, echo: 20, pan: 30}, snare: {reverb: 45}, perc: {reverb: 35, pan: 40}, cymbal: {pan: 30}},
    parts: {
      intro: {pad: 'x...............', lead: ['1..5..3.........', '1..6..5.........']},
      marche: {
        kick: ['x.........x.....', 'x......x..x.....'], snare: '........x.......', hihat: 'x.x.x.x.x.x.xxx.',
        bass: ['1-----....1-..5.', '1-----....1-..2.'], pad: 'x...............',
        lead: ['1..5..3..5..1...', '1..6..4..6..2...', '1..5..3..5..8...', '7..5..3..2..1...'],
      },
      traque: {
        kick: ['x.....x...x..x..', 'x..x......x.....'], snare: '........X.....o.', hihat: ['x.xxx.x.x.xxxxx.', 'x.x.x.xxx.x.xxxx'], perc: '..x...x....x..xx',
        bass: ['1--.1-..8-..5-3.', '1--.1-..8-..2-1.'], pad: 'x...............',
        lead: ['1.5.3.5.1.5.3.5.', '2.6.4.6.2.6.4.6.', '1.5.3.5.1.5.8.5.', '1.4.3.2.1.......'],
        lead2: ['8-----------7---', '6-----------4---', '8-----------7---', '5---------------'],
      },
      fin: {cymbal: ['o...o...o.......', '................'], kick: ['x...............', '................'], pad: ['x...............', '................'], lead: ['1..5..3.........', '1---............']},
    },
    structure: [['Intro', 'intro', 32], ['Rythme', 'marche'], ['Variation 1', 'traque'], ['Variation 2', 'marche'], ['Variation 3', 'traque', 64, 2], ['Fin', 'fin', 32]],
  },
];

const MARKS = {o: 1, X: 2};

function barsOf(name, line, length) {
  const text = [].concat(line || '.'.repeat(16)).join('');
  const notes = Array(length).fill(false);
  for (let i = 0; i < length; i++) {
    const mark = text[i % text.length];
    if (mark === '.' || mark === '-') continue;
    let size = 1;
    while (text[(i + size) % text.length] === '-' && i + size < length) size++;
    const hold = MELODIC.includes(name) && size > 1 ? HOLDS.filter(h => h && h <= size).pop() : 0;
    notes[i] = noteValue(Number(mark) || 1, MARKS[mark] || 0, hold);
  }
  return notes;
}

function aiPlaylist(entry) {
  const blocks = entry.structure.map(([label, part, length = STEPS, repeat]) => {
    const grid = Object.fromEntries(NAMES.map(name => [name, barsOf(name, entry.parts[part][name], length)]));
    return blockOf(label, copy(grid), length, repeat);
  });
  return {title: entry.title, blocks, harmony: harmonyOf(entry.emotion)};
}

function aiSounds(entry) {
  return Object.fromEntries(NAMES.map(name => {
    const [sound = 'reel', params] = entry.sounds[name] || [];
    return [name, {...DEFAULT_SOUND, ...params, sound}];
  }));
}

const aiMix = entry => ({...entry.volumes, fx: entry.fx});
