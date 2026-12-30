(() => {
  'use strict';

  const INSTRUMENTS = {
    snare: {
      label: 'Caisse claire',
      params: {
        pitch: [['Grave', 140], ['Médium', 185], ['Aiguë', 260]],
        length: [['Courte', 0.11], ['Moyenne', 0.22], ['Longue', 0.45]],
        tone: [['Mate', 900], ['Claire', 1800], ['Brillante', 3800]],
        drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
      },
    },
    kick: {
      label: 'Kick',
      params: {
        pitch: [['Grave', 45], ['Médium', 58], ['Aigu', 75]],
        length: [['Court', 0.18], ['Moyen', 0.35], ['Long', 0.7]],
        tone: [['Rond', 0], ['Net', 0.25], ['Claquant', 0.6]],
        drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
      },
    },
    hihat: {
      label: 'Hi-hat',
      params: {
        pitch: [['Grave', 300], ['Médium', 400], ['Aigu', 540]],
        length: [['Court', 0.04], ['Moyen', 0.09], ['Ouvert', 0.3]],
        tone: [['Mat', 5000], ['Clair', 7000], ['Brillant', 9500]],
        drive: [['Nette', 0], ['Chaude', 4], ['Saturée', 16]],
      },
    },
    cymbal: {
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
      label: 'Percussion',
      params: {
        pitch: [['Grave', 180], ['Médium', 260], ['Aiguë', 370]],
        length: [['Courte', 0.1], ['Moyenne', 0.2], ['Longue', 0.38]],
        tone: [['Douce', 0.05], ['Sèche', 0.25], ['Claquée', 0.7]],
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
  const NAMES = Object.keys(INSTRUMENTS);
  const MELODIC = ['bass', 'lead'];
  const settings = Object.fromEntries(NAMES.map(name => [name, {pitch: 1, length: 1, tone: 1, drive: 0}]));
  let current = 'snare';
  const rolls = Object.fromEntries(MELODIC.map(name => [name, {notes: [], tabs: [], open: false, page: 0, writing: false, cursor: 0}]));
  let rollStep = -1, stepAt = 0;
  let armed = null;
  const $ = id => document.getElementById(id);
  let ctx = null, master = null, noise = null;
  const volumes = {};
  const muted = new Set();
  const soloed = new Set();
  const audible = name => !muted.has(name) && (!soloed.size || soloed.has(name));
  const buses = {};
  const inputs = {}, shapers = {};

  function audio() {
    if (!ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createDynamicsCompressor();
      master.connect(ctx.destination);
      for (const name of NAMES) {
        buses[name] = ctx.createGain();
        buses[name].gain.value = audible(name) ? volumes[name] / 100 : 0;
        buses[name].connect(master);
        inputs[name] = ctx.createGain();
        shapers[name] = ctx.createWaveShaper();
        inputs[name].connect(shapers[name]);
        shapers[name].connect(buses[name]);
        applyDrive(name);
      }
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }

  function envelope(instrument, t, peak, duration) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    gain.connect(inputs[instrument]);
    return gain;
  }

  function value(instrument, param) {
    const points = INSTRUMENTS[instrument].params[param];
    const position = settings[instrument][param];
    const low = Math.min(Math.floor(position), points.length - 2);
    return points[low][1] + (points[low + 1][1] - points[low][1]) * (position - low);
  }

  function applyDrive(name) {
    if (!shapers[name]) return;
    const amount = value(name, 'drive');
    shapers[name].curve = amount ? Float32Array.from({length: 1025}, (_, i) =>
      Math.tanh((i / 512 - 1) * amount) / Math.tanh(amount) / (1 + amount / 16)) : null;
  }

  function kick(t) {
    const freq = value('kick', 'pitch');
    const length = value('kick', 'length');
    const click = value('kick', 'tone');

    for (const [type, ratio, peak] of [['sine', 1, 1], ['triangle', 2, 0.3]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * ratio * 4, t);
      osc.frequency.exponentialRampToValueAtTime(freq * ratio, t + 0.08);
      osc.connect(envelope('kick', t, peak, length));
      osc.start(t);
      osc.stop(t + length);
    }

    if (!click) return;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 4000;
    source.connect(filter);
    filter.connect(envelope('kick', t, click, 0.025));
    source.start(t);
    source.stop(t + 0.03);
  }

  function snare(t) {
    const freq = value('snare', 'pitch');
    const length = value('snare', 'length');
    const cutoff = value('snare', 'tone');

    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    filter.connect(envelope('snare', t, 0.8, length));
    source.start(t);
    source.stop(t + length);

    for (const [ratio, peak] of [[1, 0.7], [1.78, 0.35]]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * ratio * 1.6, t);
      osc.frequency.exponentialRampToValueAtTime(freq * ratio, t + 0.03);
      osc.connect(envelope('snare', t, peak, length * 0.6));
      osc.start(t);
      osc.stop(t + length);
    }
  }

  function metal(instrument, t, ratios, noisePeak) {
    const freq = value(instrument, 'pitch');
    const length = value(instrument, 'length');
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = value(instrument, 'tone');
    filter.connect(envelope(instrument, t, 1, length));

    for (const ratio of ratios) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq * ratio;
      const level = ctx.createGain();
      level.gain.value = 0.2;
      osc.connect(level);
      level.connect(filter);
      osc.start(t);
      osc.stop(t + length);
    }

    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const level = ctx.createGain();
    level.gain.value = noisePeak;
    source.connect(level);
    level.connect(filter);
    source.start(t);
    source.stop(t + length);
  }

  function hihat(t) {
    metal('hihat', t, [1, 1.48, 1.8, 2.55, 2.63, 3.9], 0.4);
  }

  function cymbal(t) {
    metal('cymbal', t, [1, 1.34, 1.72, 2.19, 2.83, 3.51, 4.27], 0.7);
  }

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
    if (block.grid.pad.includes(true)) return;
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

  function bass(t, chord, note) {
    const root = chord ? rootFrequency(chord, [28, 33, 40][Math.round(settings.bass.pitch)]) : value('bass', 'pitch');
    const freq = root * interval(chord, note);
    const length = value('bass', 'length');
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = value('bass', 'tone');
    filter.connect(envelope('bass', t, 0.5, length));

    for (const [type, target] of [['sawtooth', filter], ['sine', envelope('bass', t, 0.8, length)]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.connect(target);
      osc.start(t);
      osc.stop(t + length);
    }
  }

  function perc(t) {
    const freq = value('perc', 'pitch');
    const length = value('perc', 'length');

    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(freq * 1.5, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
    osc.connect(envelope('perc', t, 0.9, length));
    osc.start(t);
    osc.stop(t + length);

    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq * 5;
    source.connect(filter);
    filter.connect(envelope('perc', t, value('perc', 'tone'), 0.04));
    source.start(t);
    source.stop(t + 0.05);
  }

  let padGate = null;

  function releasePad(t) {
    if (padGate) padGate.gain.setTargetAtTime(0, t, 0.08);
    padGate = null;
  }

  function pad(t, chord) {
    const freq = chord ? rootFrequency(chord, [45, 50, 57][Math.round(settings.pad.pitch)]) : value('pad', 'pitch');
    const third = Math.pow(2, (chord ? chord.third : 3) / 12);
    const length = value('pad', 'length');

    releasePad(t);
    padGate = ctx.createGain();
    padGate.connect(inputs.pad);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0.001, t);
    level.gain.linearRampToValueAtTime(0.12, t + length * 0.25);
    level.gain.setValueAtTime(0.12, t + length * 0.6);
    level.gain.exponentialRampToValueAtTime(0.001, t + length);
    level.connect(padGate);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = value('pad', 'tone');
    filter.connect(level);

    for (const ratio of [1, third, 1.498, 2]) {
      for (const detune of [-7, 7]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq * ratio;
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + length);
      }
    }
  }

  function lead(t, chord, note) {
    const root = chord ? rootFrequency(chord, [50, 62, 74][Math.round(settings.lead.pitch)]) : value('lead', 'pitch');
    const freq = root * interval(chord, note);
    const length = value('lead', 'length');
    const level = ctx.createGain();
    level.gain.setValueAtTime(0.001, t);
    level.gain.linearRampToValueAtTime(0.28, t + 0.01);
    level.gain.exponentialRampToValueAtTime(0.001, t + length);
    level.connect(inputs.lead);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = value('lead', 'tone');
    filter.connect(level);

    for (const [type, detune] of [['square', -4], ['triangle', 4]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + length);
    }
  }

  const VOICES = {snare, kick, hihat, cymbal, bass, perc, pad, lead};

  function hit(step = 0, note) {
    audio();
    const harmony = (song || selected >= 0) && playlist && playlist.harmony;
    VOICES[current](ctx.currentTime, harmony ? chordAt(harmony, step) : null, note);
  }

  function showSettings() {
    for (const knob of document.querySelectorAll('.tweak')) {
      const name = knob.dataset.param;
      const position = settings[current][name];
      const word = INSTRUMENTS[current].params[name][Math.round(position)][0];
      const percent = Math.round(position * 50);
      knob.querySelector('strong').textContent = word;
      knob.querySelector('small').textContent = percent + ' %';
      knob.setAttribute('aria-valuenow', String(percent));
      knob.setAttribute('aria-valuetext', word + ', ' + percent + ' %');
      knob.querySelector('.knob').style.transform = 'rotate(' + (position - 1) * 135 + 'deg)';
    }
  }

  function setParam(name, position) {
    const next = Math.round(Math.min(2, Math.max(0, position)) * 100) / 100;
    if (settings[current][name] === next) return false;
    settings[current][name] = next;
    if (name === 'drive') applyDrive(current);
    showSettings();
    return true;
  }

  for (const knob of document.querySelectorAll('.tweak')) {
    const name = knob.dataset.param;
    let last = null, changed = false;
    const angleOf = e => {
      const box = knob.querySelector('.dial').getBoundingClientRect();
      const x = e.clientX - box.left - box.width / 2;
      const y = box.top + box.height / 2 - e.clientY;
      return Math.hypot(x, y) < 10 ? null : Math.atan2(x, y) * 180 / Math.PI;
    };
    const release = () => {
      if (changed && !timer) hit();
      last = null;
      changed = false;
    };
    knob.addEventListener('pointerdown', e => {
      last = angleOf(e);
      changed = false;
      knob.setPointerCapture(e.pointerId);
    });
    knob.addEventListener('pointermove', e => {
      if (!knob.hasPointerCapture(e.pointerId)) return;
      const angle = angleOf(e);
      if (angle !== null && last !== null) {
        const turn = (angle - last + 540) % 360 - 180;
        if (setParam(name, settings[current][name] + turn / 135)) changed = true;
      }
      last = angle;
    });
    for (const type of ['pointerup', 'pointercancel']) knob.addEventListener(type, release);
    knob.addEventListener('keydown', e => {
      const step = {ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, Home: -2, End: 2}[e.key];
      if (!step) return;
      e.preventDefault();
      if (setParam(name, settings[current][name] + step) && !timer) hit();
    });
  }

  const slider = $('bpm');
  let timer = null, nextTime = 0, position = 0, bars = 0, pending = [], song = null, free = null;
  let playlist = null, selected = -1, playing = -1;

  function setBpm(value) {
    slider.value = value;
    $('bpmValue').textContent = slider.value + ' BPM';
    $('bpmBtn').querySelector('small').textContent = slider.value;
    if (playlist) persist();
  }

  const STEPS = 64;
  const SHORT = 32;
  const blockOf = (label, grid, length) => length === SHORT ? {label, grid, length} : {label, grid};
  const STORE = 'zik.patterns';
  const tracks = Object.fromEntries(NAMES.map(name => [name, new Array(STEPS).fill(false)]));
  const cells = {};
  const GEAR = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  const TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
  const MUTE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M16 9l5 6M21 9l-5 6"/></svg>';
  const SOLO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/></svg>';
  const KEYS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v9M15 4v9M12 13v7"/></svg>';
  const CHEVRONS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 5l6 6 6-6M6 13l6 6 6-6"/></svg>';
  const CHEVRON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const FILLS = [
    ['beat', 'Tous les temps', 0, 4, '1/1'],
    ['half', '1 temps sur 2', 0, 8, '1/2'],
    ['off', 'Contretemps', 2, 4, 'Ctr'],
  ];
  for (const name of NAMES) {
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'track';
    label.dataset.track = name;
    label.textContent = INSTRUMENTS[name].label;
    let press = null, held = false;
    const release = () => clearTimeout(press);
    label.addEventListener('pointerdown', e => {
      release();
      held = false;
      if (e.button === 0) press = setTimeout(() => { held = true; openSound(name); }, 500);
    });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) label.addEventListener(type, release);
    label.addEventListener('contextmenu', e => {
      e.preventDefault();
      release();
      openSound(name);
    });
    label.addEventListener('click', e => {
      if (held && e.detail !== 0) return;
      select(name);
      hit();
    });
    const line = document.createElement('div');
    line.className = 'line folded';
    const config = document.createElement('button');
    config.type = 'button';
    config.className = 'config';
    config.dataset.track = name;
    config.innerHTML = GEAR;
    config.setAttribute('aria-label', 'Réglages du son : ' + INSTRUMENTS[name].label);
    config.addEventListener('click', () => openSound(name));
    const head = document.createElement('div');
    head.className = 'head folded';
    head.append(label, config);
    for (const [kind, set, icon, title] of [['mute', muted, MUTE, 'Couper'], ['solo', soloed, SOLO, 'Solo']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = kind;
      button.dataset.track = name;
      button.innerHTML = icon;
      button.title = title;
      button.setAttribute('aria-label', title + ' : ' + INSTRUMENTS[name].label);
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        disarm();
        if (!set.delete(name)) set.add(name);
        button.setAttribute('aria-pressed', String(set.has(name)));
        applyMix();
      });
      head.appendChild(button);
    }
    for (const [key, title, first, every, text] of FILLS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'fill';
      button.dataset.fill = key;
      button.dataset.track = name;
      button.title = title;
      button.setAttribute('aria-label', title + ' : ' + INSTRUMENTS[name].label);
      button.textContent = text;
      button.addEventListener('click', () => {
        disarm();
        for (let i = 0; i < STEPS; i++) tracks[name][i] = i % every === first;
        sync();
        select(name);
      });
      head.appendChild(button);
    }
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'clear';
    clear.dataset.track = name;
    clear.title = 'Vider la piste';
    clear.setAttribute('aria-label', 'Vider la piste : ' + INSTRUMENTS[name].label);
    clear.innerHTML = TRASH;
    clear.addEventListener('click', () => {
      disarm();
      tracks[name].fill(false);
      sync();
      select(name);
    });
    head.appendChild(clear);
    const fold = document.createElement('button');
    fold.type = 'button';
    fold.className = 'fold';
    fold.dataset.track = name;
    fold.title = 'Plier ou déplier la piste';
    fold.setAttribute('aria-label', 'Plier ou déplier la piste : ' + INSTRUMENTS[name].label);
    fold.setAttribute('aria-expanded', 'false');
    fold.innerHTML = CHEVRON;
    fold.addEventListener('click', () => {
      const folded = line.classList.toggle('folded');
      head.classList.toggle('folded', folded);
      fold.setAttribute('aria-expanded', String(!folded));
    });
    head.appendChild(fold);
    $('grid').append(head, line);
    if (MELODIC.includes(name)) buildRoll(name, head, line);
    cells[name] = Array.from({length: STEPS}, (_, i) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = Math.floor(i / 4) % 2 ? 'cell odd' : 'cell';
      cell.dataset.track = name;
      cell.textContent = i + 1;
      cell.addEventListener('click', () => {
        tracks[name][i] = !tracks[name][i];
        sync();
        select(name);
        if (tracks[name][i] && !timer) hit(i);
        showRoll();
      });
      line.appendChild(cell);
      return cell;
    });
  }
  function applyMix() {
    for (const name of NAMES) {
      document.querySelector('.track[data-track=' + name + ']').classList.toggle('silent', !audible(name));
      if (buses[name]) buses[name].gain.value = audible(name) ? volumes[name] / 100 : 0;
    }
  }

  function openSound(name) {
    const dialog = $('soundDialog');
    if (dialog.open) return;
    disarm();
    select(name);
    $('soundTitle').textContent = INSTRUMENTS[name].label;
    dialog.showModal();
  }
  $('soundClose').addEventListener('click', () => $('soundDialog').close());

  function showSteps() {
    for (const name of NAMES) cells[name].forEach((cell, i) => cell.setAttribute('aria-pressed', String(Boolean(tracks[name][i]))));
    showRoll();
  }

  function playhead(index) {
    for (const name of NAMES) cells[name].forEach((cell, i) => cell.classList.toggle('current', i === index));
    rollStep = index;
    stepAt = performance.now();
    for (const roll of Object.values(rolls)) if (roll.open && index >= 0) roll.page = Math.floor(index / 16);
    showRoll();
  }

  const degreeAt = (name, step) => tracks[name][step] === true ? 1 : tracks[name][step] || 0;

  const rollLength = () => $('grid').classList.contains('short') ? SHORT : STEPS;

  function targetStep(name) {
    const length = rollLength();
    if (!timer || rollStep < 0) return rolls[name].cursor % length;
    const late = performance.now() - stepAt > 7500 / Number(slider.value);
    return (rollStep + (late ? 1 : 0)) % length;
  }

  function moveCursor(name, offset) {
    const length = rollLength(), roll = rolls[name];
    roll.cursor = (roll.cursor % length + offset + length) % length;
    roll.page = Math.floor(roll.cursor / 16);
    showRoll();
  }

  function writeNote(name, degree) {
    const step = targetStep(name);
    tracks[name][step] = degree > 1 ? degree : degree === 1;
    sync();
    select(name);
    if (!timer) moveCursor(name, 1);
    return step;
  }

  function playKey(name, degree) {
    select(name);
    const roll = rolls[name];
    const step = roll.writing ? writeNote(name, degree) : timer && rollStep >= 0 ? rollStep : roll.page * 16;
    hit(step, degree);
  }

  function showRoll() {
    const pages = $('grid').classList.contains('short') ? 2 : 4;
    for (const [name, roll] of Object.entries(rolls)) {
      if (roll.page >= pages) roll.page = 0;
      for (const note of roll.notes) {
        const step = roll.page * 16 + Number(note.dataset.column);
        note.setAttribute('aria-pressed', String(degreeAt(name, step) === Number(note.dataset.degree)));
        note.classList.toggle('current', step === (roll.writing && !timer ? roll.cursor % rollLength() : rollStep));
      }
      roll.tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === roll.page)));
    }
  }

  function buildRoll(name, head, line) {
    const state = rolls[name];
    const roll = document.createElement('div');
    roll.className = 'roll';
    roll.dataset.track = name;
    const tabs = document.createElement('div');
    tabs.className = 'pages';
    for (let page = 0; page < 4; page++) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.textContent = page * 16 + 1 + ' – ' + (page * 16 + 16);
      tab.addEventListener('click', () => { state.page = page; state.cursor = page * 16; showRoll(); });
      tabs.appendChild(tab);
      state.tabs.push(tab);
    }
    const notes = document.createElement('div');
    notes.className = 'notes';
    for (let degree = 8; degree >= 1; degree--) {
      const label = document.createElement('span');
      label.textContent = degree;
      notes.appendChild(label);
      for (let column = 0; column < 16; column++) {
        const note = document.createElement('button');
        note.type = 'button';
        note.className = [1, 5, 8].includes(degree) ? 'note strong' : 'note';
        note.dataset.degree = degree;
        note.dataset.column = column;
        note.setAttribute('aria-label', 'Pas ' + (column + 1) + ' de la page, note ' + degree);
        note.addEventListener('click', () => {
          const step = state.page * 16 + column;
          const same = degreeAt(name, step) === degree;
          state.cursor = step;
          tracks[name][step] = same ? false : degree === 1 ? true : degree;
          sync();
          select(name);
          if (!same && !timer) hit(step, degree);
        });
        notes.appendChild(note);
        state.notes.push(note);
      }
    }
    const keyboard = document.createElement('div');
    keyboard.className = 'clavier';
    for (let degree = 1; degree <= 8; degree++) {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = [1, 5, 8].includes(degree) ? 'key strong' : 'key';
      key.dataset.degree = degree;
      key.textContent = degree;
      key.setAttribute('aria-label', 'Jouer la note ' + degree);
      key.addEventListener('pointerdown', () => playKey(name, degree));
      key.addEventListener('pointerup', () => audio());
      key.addEventListener('click', event => { if (!event.detail) playKey(name, degree); });
      keyboard.appendChild(key);
    }
    const entry = document.createElement('div');
    entry.className = 'entry';
    const add = (kind, text, label, action) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = kind;
      button.textContent = text;
      button.setAttribute('aria-label', label);
      button.addEventListener('click', () => action(button));
      entry.appendChild(button);
      return button;
    };
    add('write', 'Écrire', 'Écrire les notes jouées dans la grille', button => {
      state.writing = entry.classList.toggle('writing');
      button.setAttribute('aria-pressed', String(state.writing));
      state.cursor = state.page * 16;
      showRoll();
    }).setAttribute('aria-pressed', 'false');
    add('previous', 'Reculer', 'Reculer d’un pas', () => moveCursor(name, -1));
    add('rest', 'Silence', 'Écrire un silence', () => writeNote(name, 0));
    roll.append(tabs, notes, keyboard, entry);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'keys';
    toggle.dataset.track = name;
    toggle.title = 'Grille de notes';
    toggle.setAttribute('aria-label', 'Grille de notes : ' + INSTRUMENTS[name].label);
    toggle.setAttribute('aria-pressed', 'false');
    toggle.innerHTML = KEYS;
    toggle.addEventListener('click', () => {
      state.open = line.classList.toggle('rolled');
      toggle.setAttribute('aria-pressed', String(state.open));
      showRoll();
    });
    head.appendChild(toggle);
    line.after(roll);
  }

  function select(instrument) {
    current = instrument;
    for (const label of document.querySelectorAll('.track')) label.classList.toggle('active', label.dataset.track === instrument);
    showSettings();
    showSteps();
  }
  select(current);

  function fill(grid) {
    for (const name of NAMES) for (let i = 0; i < STEPS; i++) tracks[name][i] = grid[name][i];
    showSteps();
  }

  function flash(name) {
    document.querySelector('.track[data-track=' + name + ']').animate(
      [{background: '#ffd166', borderColor: '#ffd166', color: '#14141f', transform: 'scale(1.08)'}, {transform: 'scale(1)'}],
      {duration: 220, easing: 'ease-out'});
  }

  function schedule() {
    while (nextTime < ctx.currentTime + 0.1) {
      const delay = Math.max(0, (nextTime - ctx.currentTime) * 1000);
      const index = bars;
      const bar = song && song.bars[index];
      if (song && !bar) {
        clearInterval(timer);
        pending.push(setTimeout(stop, delay));
        return;
      }
      const block = bar || (playlist && selected >= 0 ? playlist.blocks[selected] : null);
      const length = (block && block.length) || STEPS;
      const step = position % length;
      const grid = bar ? bar.grid : tracks;
      const played = NAMES.filter(name => grid[name][step]);
      const harmony = (song || selected >= 0) && playlist && playlist.harmony;
      const chord = harmony ? chordAt(harmony, step) : null;
      for (const name of played) VOICES[name](nextTime, chord, grid[name][step]);
      pending.push(setTimeout(() => {
        if (bar && step === 0) {
          playing = index;
          fill(bar.grid);
          renderPlaylist();
        }
        playhead(step);
        played.filter(audible).forEach(flash);
      }, delay));
      if (pending.length > 8) pending.shift();
      nextTime += 15 / Number(slider.value);
      position = step + 1;
      if (position >= length) {
        position = 0;
        bars++;
      }
    }
  }

  function showButton(playing) {
    $('playBtn').setAttribute('aria-pressed', String(playing));
    $('playBtn').setAttribute('aria-label', playing ? 'Arrêter le pattern' : 'Jouer le pattern');
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    pending.forEach(clearTimeout);
    pending = [];
    releasePad(ctx.currentTime);
    playhead(-1);
    showButton(false);
    if (song) {
      song = null;
      playing = -1;
      fill(selected >= 0 ? playlist.blocks[selected].grid : free);
      renderPlaylist();
    }
  }

  function start(next) {
    stop();
    audio();
    if (next) {
      song = next;
      if (selected < 0) free = copy(tracks);
    }
    position = 0;
    bars = 0;
    nextTime = ctx.currentTime + 0.05;
    timer = setInterval(schedule, 25);
    schedule();
    showButton(true);
  }

  const sliders = {};
  const outputs = {};

  function setVolume(name, value) {
    volumes[name] = value;
    sliders[name].value = value;
    outputs[name].textContent = value + ' %';
    if (buses[name]) buses[name].gain.value = audible(name) ? value / 100 : 0;
  }

  for (const name of NAMES) {
    volumes[name] = 100;
    const row = document.createElement('label');
    const title = document.createElement('span');
    title.textContent = INSTRUMENTS[name].label;
    const input = document.createElement('input');
    input.type = 'range';
    input.min = 0;
    input.max = 100;
    input.step = 5;
    input.dataset.track = name;
    const output = document.createElement('output');
    input.addEventListener('input', () => {
      setVolume(name, Number(input.value));
      saveMix();
    });
    input.addEventListener('change', () => { if (!timer) { audio(); VOICES[name](ctx.currentTime); } });
    row.append(title, input, output);
    $('mixer').appendChild(row);
    sliders[name] = input;
    outputs[name] = output;
    setVolume(name, volumes[name]);
  }

  const foldAll = document.createElement('button');
  foldAll.type = 'button';
  foldAll.id = 'foldAll';
  foldAll.title = 'Déplier ou replier tous les instruments';
  foldAll.setAttribute('aria-label', foldAll.title);
  foldAll.setAttribute('aria-expanded', 'false');
  foldAll.innerHTML = CHEVRONS;
  const folds = [...document.querySelectorAll('.fold')];
  const allOpen = () => folds.every(fold => fold.getAttribute('aria-expanded') === 'true');
  foldAll.addEventListener('click', () => {
    const open = !allOpen();
    for (const fold of folds) {
      if ((fold.getAttribute('aria-expanded') === 'true') !== open) fold.click();
    }
  });
  for (const fold of folds) fold.addEventListener('click', () => foldAll.setAttribute('aria-expanded', String(allOpen())));
  $('grid').querySelector('.head').append(foldAll, $('playBtn'));
  $('foldBtn').addEventListener('click', () => {
    const folded = $('grid').classList.toggle('folded');
    $('foldBtn').setAttribute('aria-expanded', String(!folded));
  });

  $('mixerBtn').addEventListener('click', () => {
    const open = $('mixer').hidden;
    $('mixer').hidden = !open;
    $('mixerBtn').setAttribute('aria-expanded', String(open));
  });

  $('filesBtn').addEventListener('click', () => {
    if (song) stop();
    say('');
    renderPatterns();
    renderPlaylists();
    $('filesDialog').showModal();
  });
  $('filesClose').addEventListener('click', () => $('filesDialog').close());
  $('filesDialog').addEventListener('close', disarm);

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
    if (MELODIC.includes(name) && Number.isInteger(value) && value >= 2 && value <= 8) return value;
    return value === true;
  }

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
      } else if (PRESETS.some(p => p.name === playlist.title)) {
        localStorage.setItem(MIX_STORE, JSON.stringify({...readMixes(), [playlist.title]: volumes}));
      }
    } catch (e) {
      $('songMessage').textContent = 'Mixage non enregistré sur ce téléphone.';
    }
  }

  function snapshot(list) {
    return {...list, bpm: Number(slider.value), settings, volumes};
  }

  function parsePlaylist(stored) {
    if (!stored || typeof stored.title !== 'string' || !Array.isArray(stored.blocks)) return null;
    return {...stored, blocks: stored.blocks.filter(b => b && b.grid).map(b => blockOf(String(b.label), copy(b.grid), b.length))};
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
    const mood = harmony => (harmony && harmony.emotion) || '';
    const preset = PRESETS.find(p => p.name === current.title);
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

  function savePlaylist() {
    disarm();
    if (!playlist.blocks.length) {
      $('songMessage').textContent = 'Playlist vide : ajoutez un bloc.';
      return;
    }
    const title = playlist.saved || freeName(playlist.title === DRAFT ? '' : playlist.title);
    try {
      playlist.title = title;
      playlist.saved = title;
      upsertPlaylist(snapshot(playlist));
    } catch (e) {
      delete playlist.saved;
      $('songMessage').textContent = 'Enregistrement impossible sur ce téléphone.';
      return;
    }
    persist();
    renderPlaylist();
    $('songMessage').textContent = 'Playlist « ' + title + ' » enregistrée.';
  }

  function sync() {
    const index = song ? playing : selected;
    if (!playlist || index < 0) return;
    playlist.blocks[index].grid = copy(tracks);
    persist();
  }

  function renderPlaylist() {
    const shown = playlist && playlist.blocks[song ? playing : selected];
    $('grid').classList.toggle('short', Boolean(shown) && shown.length === SHORT);
    showRoll();
    $('playlist').hidden = !playlist;
    if (!playlist) return;
    const active = song ? playing : selected;
    $('playlistTitle').textContent = playlist.title;
    $('emotion').value = (playlist.harmony && playlist.harmony.emotion) || '';
    $('songPlay').setAttribute('aria-pressed', String(Boolean(song)));
    $('songPlay').setAttribute('aria-label', song ? 'Arrêter la playlist' : 'Jouer la playlist');
    $('songPlay').disabled = !playlist.blocks.length;
    $('songPlay').querySelector('small').textContent = song ? 'Stop' : 'Jouer';
    const list = $('blocks');
    list.textContent = '';
    playlist.blocks.forEach((block, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'block';
      button.setAttribute('aria-pressed', String(i === active));
      button.textContent = (i + 1) + '. ' + block.label;
      button.dataset.index = i;
      draggable(button, i);
      list.appendChild(button);
    });
    document.querySelector('.block-actions').hidden = Boolean(song) || selected < 0;
    $('blockAdd').disabled = Boolean(song);
    $('blockCopy').disabled = $('blockRemove').disabled = Boolean(song) || selected < 0;
    $('blockLeft').disabled = Boolean(song) || selected <= 0;
    $('blockRight').disabled = Boolean(song) || selected < 0 || selected >= playlist.blocks.length - 1;
    $('songMessage').textContent = !song && selected >= 0
      ? 'La grille modifie le bloc ' + (selected + 1) + '. Touchez-le à nouveau pour le quitter.'
      : (playlist.blocks.length ? 'Touchez un bloc pour le voir et le modifier.' : 'Préparez la grille puis « + Ajouter ».');
    const harmony = playlist.harmony;
    if (harmony) {
      const chords = harmony.chords.map(([step]) => {
        const chord = chordAt(harmony, step);
        const name = NOTE_NAMES[chord.root] + (chord.third === 3 ? ' m' : '');
        return name.charAt(0).toUpperCase() + name.slice(1);
      });
      $('songMessage').textContent = harmony.emotion + ' : ' + chords.join(', ') + '. ' + $('songMessage').textContent;
    }
  }

  function draggable(button, from) {
    let origin = null, dragging = false, target = null, moved = false;
    const mark = next => {
      if (target) target.classList.remove('drop');
      target = next;
      if (target) target.classList.add('drop');
    };
    const end = () => {
      origin = null;
      dragging = false;
      button.classList.remove('dragged');
      button.style.transform = '';
      mark(null);
    };
    button.addEventListener('pointerdown', e => {
      moved = false;
      if (e.button !== 0) return;
      origin = {x: e.clientX, y: e.clientY};
      button.setPointerCapture(e.pointerId);
    });
    button.addEventListener('pointermove', e => {
      if (!origin) return;
      const dx = e.clientX - origin.x, dy = e.clientY - origin.y;
      if (!dragging && Math.hypot(dx, dy) < 8) return;
      dragging = moved = true;
      button.classList.add('dragged');
      button.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const block = under && under.closest('.block');
      mark(block && block !== button ? block : null);
    });
    button.addEventListener('pointerup', () => {
      const to = dragging && target ? Number(target.dataset.index) : -1;
      end();
      if (to >= 0) dropBlock(from, to);
    });
    button.addEventListener('pointercancel', end);
    button.addEventListener('click', e => {
      if (moved && e.detail !== 0) return;
      choose(from);
    });
  }

  function dropBlock(from, to) {
    disarm();
    stop();
    if (selected < 0) free = copy(tracks);
    const [block] = playlist.blocks.splice(from, 1);
    playlist.blocks.splice(to, 0, block);
    selected = to;
    fill(block.grid);
    persist();
    renderPlaylist();
  }

  function deselect() {
    if (selected < 0) return;
    selected = -1;
    fill(free);
    renderPlaylist();
  }

  function choose(index) {
    disarm();
    stop();
    if (selected === index) return deselect();
    if (selected < 0) free = copy(tracks);
    selected = index;
    fill(playlist.blocks[index].grid);
    renderPlaylist();
  }

  function nextVariation() {
    let number = 1;
    while (playlist.blocks.some(b => b.label === 'Variation ' + number)) number++;
    return 'Variation ' + number;
  }

  function choosePart() {
    disarm();
    stop();
    for (const button of document.querySelectorAll('#partDialog [data-part]')) {
      const part = button.dataset.part;
      button.textContent = part === 'Variation' ? nextVariation() : part;
      button.hidden = part !== 'Variation' && playlist.blocks.some(b => b.label === part);
    }
    $('partDialog').showModal();
  }

  function addBlock(label) {
    disarm();
    stop();
    const at = selected < 0 ? playlist.blocks.length : selected + 1;
    if (selected < 0) free = copy(tracks);
    const length = selected < 0 ? STEPS : playlist.blocks[selected].length;
    playlist.blocks.splice(at, 0, blockOf(label, copy(tracks), length));
    if (playlist.harmony) {
      addPad(playlist.blocks[at]);
      fill(playlist.blocks[at].grid);
    }
    selected = at;
    persist();
    renderPlaylist();
  }

  function moveBlock(offset) {
    stop();
    const [block] = playlist.blocks.splice(selected, 1);
    selected += offset;
    playlist.blocks.splice(selected, 0, block);
    persist();
    renderPlaylist();
  }

  function openPlaylist(next, bpm) {
    stop();
    deselect();
    keepDraft(playlist);
    playlist = next;
    applySounds(null, readMixes()[next.title]);
    persist();
    if (bpm) setBpm(bpm);
    $('filesDialog').close();
    if (playlist.blocks.length) {
      free = copy(tracks);
      selected = Math.max(0, playlist.blocks.findIndex(b => b.label === 'Rythme'));
      fill(playlist.blocks[selected].grid);
    }
    renderPlaylist();
    if (playlist.blocks.length) start({bars: playlist.blocks});
    renderPlaylist();
  }

  $('blockAdd').addEventListener('click', choosePart);
  for (const button of document.querySelectorAll('#partDialog [data-part]')) {
    button.addEventListener('click', () => {
      $('partDialog').close();
      addBlock(button.textContent);
    });
  }
  $('partClose').addEventListener('click', () => $('partDialog').close());
  $('blockLeft').addEventListener('click', () => moveBlock(-1));
  $('blockRight').addEventListener('click', () => moveBlock(1));
  $('blockCopy').addEventListener('click', () => {
    stop();
    const block = playlist.blocks[selected];
    playlist.blocks.splice(selected + 1, 0, blockOf(block.label, copy(block.grid), block.length));
    selected++;
    persist();
    renderPlaylist();
  });
  $('blockRemove').addEventListener('click', () => {
    stop();
    playlist.blocks.splice(selected, 1);
    selected = -1;
    fill(free);
    persist();
    renderPlaylist();
  });
  $('playlistClose').addEventListener('click', () => {
    if (!confirmTwice($('playlistClose'), 'Effacer ?')) return;
    stop();
    deselect();
    playlist = null;
    persist();
    renderPlaylist();
  });
  $('songPlay').addEventListener('click', () => {
    disarm();
    if (song) return stop();
    start({bars: playlist.blocks});
    renderPlaylist();
  });
  $('songNew').addEventListener('click', () => openPlaylist(blank()));
  $('songSave').addEventListener('click', savePlaylist);
  for (const emotion of Object.keys(EMOTIONS)) $('emotion').add(new Option(emotion, emotion));
  $('emotion').addEventListener('change', () => {
    disarm();
    const emotion = $('emotion').value;
    if (emotion) {
      playlist.harmony = harmonyOf(emotion);
      playlist.blocks.forEach(addPad);
    } else {
      delete playlist.harmony;
    }
    const shown = playlist.blocks[song ? playing : selected];
    if (shown) fill(shown.grid);
    persist();
    renderPlaylist();
  });

  for (const preset of PRESETS) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = preset.name;
    button.addEventListener('click', () => openPlaylist(presetSong(preset), preset.bpm));
    item.appendChild(button);
    $('songs').appendChild(item);
  }

  let previous = null;
  try {
    previous = parsePlaylist(JSON.parse(localStorage.getItem(SONG_STORE)));
  } catch (e) {
    previous = null;
  }
  let session = null;
  try {
    session = JSON.parse(localStorage.getItem(SESSION_STORE));
  } catch (e) {
    session = null;
  }
  playlist = previous || (session && session.closed ? null : blank());
  persist();
  window.addEventListener('pagehide', persist);
  renderPlaylist();

  for (const folder of document.querySelectorAll('.folders button')) {
    folder.addEventListener('click', () => {
      disarm();
      for (const other of document.querySelectorAll('.folders button')) {
        other.setAttribute('aria-pressed', String(other === folder));
        $(other.dataset.folder).hidden = other !== folder;
      }
    });
  }
  $('bpmBtn').addEventListener('click', () => {
    const open = $('tempo').hidden;
    $('tempo').hidden = !open;
    $('bpmBtn').setAttribute('aria-expanded', String(open));
  });

  function readPatterns() {
    const list = JSON.parse(localStorage.getItem(STORE) || '[]');
    return list.filter(p => p && typeof p.name === 'string' && (p.tracks || Array.isArray(p.steps)));
  }

  function writePatterns(list) {
    localStorage.setItem(STORE, JSON.stringify(list));
  }

  function say(text) {
    $('message').textContent = text;
  }

  function confirmTwice(button, label) {
    if (armed === button) {
      disarm();
      return true;
    }
    disarm();
    armed = button;
    const target = button.querySelector('small') || button;
    button.dataset.label = target.textContent;
    target.textContent = label;
    return false;
  }

  function disarm() {
    if (armed) (armed.querySelector('small') || armed).textContent = armed.dataset.label;
    armed = null;
  }

  function applySounds(sounds, levels) {
    for (const name of NAMES) {
      for (const param of Object.keys(settings[name])) {
        const stored = sounds && sounds[name];
        if (!stored) continue;
        const position = param in stored ? stored[param] : param === 'drive' ? 0 : settings[name][param];
        if (Number.isFinite(position)) settings[name][param] = Math.min(2, Math.max(0, position));
      }
      applyDrive(name);
    }
    for (const name of NAMES) {
      const volume = levels && levels[name];
      setVolume(name, Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) : 100);
    }
  }

  function loadPattern(pattern) {
    deselect();
    const saved = pattern.tracks || {snare: pattern.steps};
    const sounds = pattern.tracks ? pattern.settings : {snare: pattern.settings};
    fill(copy(saved));
    applySounds(sounds, pattern.volumes);
    showSettings();
    showSteps();
    if (pattern.bpm) setBpm(pattern.bpm);
    $('patternName').value = pattern.name;
    $('filesDialog').close();
  }

  function renderPlaylists() {
    const list = $('playlists');
    list.textContent = '';
    let saved = [];
    try {
      saved = readPlaylists();
    } catch (e) {
      say('Playlists illisibles sur ce téléphone.');
    }
    for (const entry of saved) {
      const item = document.createElement('li');
      const load = document.createElement('button');
      load.type = 'button';
      load.className = 'load';
      load.textContent = 'Playlist : ' + entry.title;
      load.addEventListener('click', () => {
        disarm();
        const next = {title: entry.title, blocks: entry.blocks};
        if (entry.title !== DRAFT) next.saved = entry.title;
        if (entry.harmony) next.harmony = entry.harmony;
        openPlaylist(next, entry.bpm);
        applySounds(entry.settings, entry.volumes);
        showSettings();
        persist();
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove';
      remove.textContent = 'Supprimer';
      remove.addEventListener('click', () => {
        if (!confirmTwice(remove, 'Confirmer')) return;
        try {
          localStorage.setItem(LIST_STORE, JSON.stringify(readPlaylists().filter(p => p.title !== entry.title)));
          if (playlist && playlist.saved === entry.title) delete playlist.saved;
          say('Playlist « ' + entry.title + ' » supprimée.');
        } catch (e) {
          say('Suppression impossible sur ce téléphone.');
        }
        renderPlaylists();
      });
      item.append(load, remove);
      list.appendChild(item);
    }
  }

  function renderPatterns() {
    const list = $('patterns');
    list.textContent = '';
    let patterns = [];
    try {
      patterns = readPatterns();
    } catch (e) {
      say('Patterns illisibles sur ce téléphone.');
    }
    for (const pattern of patterns) {
      const item = document.createElement('li');
      const load = document.createElement('button');
      load.type = 'button';
      load.className = 'load';
      load.textContent = pattern.name;
      load.addEventListener('click', () => { disarm(); loadPattern(pattern); });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove';
      remove.textContent = 'Supprimer';
      remove.addEventListener('click', () => {
        if (!confirmTwice(remove, 'Confirmer')) return;
        try {
          writePatterns(readPatterns().filter(p => p.name !== pattern.name));
          say('Pattern « ' + pattern.name + ' » supprimé.');
        } catch (e) {
          say('Suppression impossible sur ce téléphone.');
        }
        renderPatterns();
      });
      item.append(load, remove);
      list.appendChild(item);
    }
  }

  $('saveForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('patternName').value.trim();
    if (!name) return say('Donnez un nom au pattern.');
    if (!NAMES.some(name => tracks[name].some(Boolean))) return say('La grille est vide.');
    try {
      const patterns = readPatterns();
      const index = patterns.findIndex(p => p.name === name);
      if (index >= 0 && !confirmTwice($('recBtn'), 'Remplacer ?')) return;
      disarm();
      const pattern = {name, tracks, bpm: Number(slider.value), settings, volumes};
      if (index >= 0) patterns[index] = pattern;
      else patterns.push(pattern);
      writePatterns(patterns);
      $('patternName').blur();
      renderPatterns();
      say('Pattern « ' + name + ' » enregistré.');
    } catch (err) {
      say('Enregistrement impossible sur ce téléphone.');
    }
  });
  $('patternName').addEventListener('input', disarm);

  $('clearBtn').addEventListener('click', () => {
    if (song) stop();
    for (const name of NAMES) tracks[name].fill(false);
    sync();
    showSteps();
    $('patternName').value = '';
    say('');
  });

  renderPatterns();

  $('playBtn').addEventListener('click', () => timer ? stop() : start());
  slider.addEventListener('input', () => setBpm(slider.value));
  $('bpmDown').addEventListener('click', () => setBpm(Number(slider.value) - 5));
  $('bpmUp').addEventListener('click', () => setBpm(Number(slider.value) + 5));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  function saveSession() {
    const grid = selected >= 0 || song ? free : tracks;
    try {
      localStorage.setItem(SESSION_STORE, JSON.stringify({
        grid: grid || tracks,
        closed: !playlist,
        selected,
        current,
        rolls: Object.fromEntries(MELODIC.map(name => [name, {open: rolls[name].open, page: rolls[name].page}])),
        open: NAMES.filter(name => !cells[name][0].parentElement.classList.contains('folded')),
        gridFolded: $('grid').classList.contains('folded'),
        muted: [...muted],
        soloed: [...soloed],
        mixer: !$('mixer').hidden,
        tempo: !$('tempo').hidden,
        patternName: $('patternName').value,
        bpm: Number(slider.value),
        settings,
        volumes,
        scroll: window.scrollY,
      }));
    } catch (e) {
      return;
    }
  }

  function restoreSession() {
    if (!session || !session.grid) return;
    applySounds(session.settings, session.volumes);
    if (session.bpm) setBpm(session.bpm);
    const grid = copy(session.grid);
    if (playlist && playlist.blocks[session.selected]) {
      selected = session.selected;
      free = grid;
      fill(playlist.blocks[selected].grid);
    } else {
      fill(grid);
    }
    for (const fold of document.querySelectorAll('.fold')) {
      if (Array.isArray(session.open) && session.open.includes(fold.dataset.track)) fold.click();
    }
    if (session.gridFolded) $('foldBtn').click();
    const stored = session.rolls || {bass: {open: session.roll, page: session.rollPage}};
    for (const name of MELODIC) {
      const saved = stored[name] || {};
      if (saved.open) document.querySelector('.keys[data-track=' + name + ']').click();
      if (saved.page > 0 && saved.page < 4) rolls[name].page = Math.floor(saved.page);
    }
    showRoll();
    for (const [kind, names] of [['mute', session.muted], ['solo', session.soloed]]) {
      for (const name of Array.isArray(names) ? names : []) {
        const button = document.querySelector('.' + kind + '[data-track="' + name + '"]');
        if (button) button.click();
      }
    }
    if (session.mixer) $('mixerBtn').click();
    if (session.tempo) $('bpmBtn').click();
    $('patternName').value = session.patternName || '';
    select(INSTRUMENTS[session.current] ? session.current : current);
    renderPlaylist();
    window.scrollTo(0, session.scroll || 0);
  }

  history.scrollRestoration = 'manual';
  setBpm(slider.value);
  restoreSession();
  for (const type of ['click', 'input', 'change', 'pointerup']) document.addEventListener(type, () => setTimeout(saveSession));
  window.addEventListener('scroll', saveSession, {passive: true});
  window.addEventListener('pagehide', saveSession);
  document.addEventListener('visibilitychange', saveSession);
})();
