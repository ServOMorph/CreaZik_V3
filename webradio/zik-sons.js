'use strict';

const settings = Object.fromEntries(NAMES.map(name => [name, {...DEFAULT_SOUND, sound: 'reel'}]));
const soundOf = name => SOUNDS[name].find(sound => sound.id === settings[name].sound) || SOUNDS[name][0];
let ctx = null, master = null, noise = null;
const volumes = {};
const muted = new Set();
const soloed = new Set();
const audible = name => !muted.has(name) && (!soloed.size || soloed.has(name));
const buses = {};
const analysers = {};
const HEADROOM = 0.75;
const inputs = {}, shapers = {}, filters = {};
const effects = {};
const routes = {}, panners = {}, sends = {};
const FX = {pan: [-100, 100], reverb: [0, 100], echo: [0, 100]};
let output = null, reverb = null, echo = null;

const fxOf = name => effects[name] || (effects[name] = {pan: 0, reverb: 0, echo: 0});
const destination = name => buses[INSTRUMENTS[name].group] || master;

function impulse() {
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 1.8, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
  }
  return buffer;
}

function buildEffects() {
  reverb = ctx.createConvolver();
  reverb.buffer = impulse();
  reverb.connect(master);
  echo = ctx.createDelay(2);
  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 3000;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.35;
  echo.connect(damp);
  damp.connect(master);
  damp.connect(feedback);
  feedback.connect(echo);
  tuneEcho();
}

function tuneEcho() {
  if (echo) echo.delayTime.value = 45 / Number($('bpm').value);
}

function applySends(name) {
  if (!sends[name]) return;
  const group = INSTRUMENTS[name].group;
  const level = (group ? volumes[group] / 100 : 1) / 100;
  sends[name].reverb.gain.value = fxOf(name).reverb * level;
  sends[name].echo.gain.value = fxOf(name).echo * level * 0.7;
}

function applyPan(name) {
  const route = routes[name];
  if (!route) return;
  const pan = fxOf(name).pan / 100;
  route.disconnect();
  if (pan && panners[name]) {
    panners[name].pan.value = pan;
    route.gain.value = Math.SQRT2;
    route.connect(panners[name]);
  } else {
    route.gain.value = 1;
    route.connect(destination(name));
  }
}

function audio() {
  if (!ctx) {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    buildGraph();
  }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}

function buildGraph() {
  master = ctx.createDynamicsCompressor();
  output = ctx.createGain();
  output.gain.value = HEADROOM * volumes.total / 100;
  master.connect(output);
  output.connect(ctx.destination);
  analysers.total = analyser(output);
  for (const group of Object.keys(GROUPS)) {
    buses[group] = ctx.createGain();
    buses[group].gain.value = volumes[group] / 100;
    buses[group].connect(master);
    analysers[group] = analyser(buses[group]);
  }
  buildEffects();
  for (const name of NAMES) {
    buses[name] = ctx.createGain();
    buses[name].gain.value = audible(name) ? volumes[name] / 100 : 0;
    routes[name] = ctx.createGain();
    buses[name].connect(routes[name]);
    if (ctx.createStereoPanner) {
      panners[name] = ctx.createStereoPanner();
      panners[name].connect(destination(name));
    }
    sends[name] = {reverb: ctx.createGain(), echo: ctx.createGain()};
    buses[name].connect(sends[name].reverb);
    buses[name].connect(sends[name].echo);
    sends[name].reverb.connect(reverb);
    sends[name].echo.connect(echo);
    applySends(name);
    applyPan(name);
    analysers[name] = analyser(buses[name]);
    inputs[name] = ctx.createGain();
    shapers[name] = ctx.createWaveShaper();
    filters[name] = ctx.createBiquadFilter();
    filters[name].type = 'lowpass';
    filters[name].Q.value = 0;
    inputs[name].connect(shapers[name]);
    shapers[name].connect(filters[name]);
    filters[name].connect(buses[name]);
    applyChain(name);
  }
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

function analyser(source) {
  const node = ctx.createAnalyser();
  node.fftSize = 2048;
  source.connect(node);
  return node;
}

let accented = null;
const target = instrument => accented || inputs[instrument];
const ACCENTS = [1, 0.45, 1.5];

function voice(name, t, chord, value) {
  const level = levelOf(value);
  if (level) {
    accented = ctx.createGain();
    accented.gain.value = ACCENTS[level];
    accented.connect(inputs[name]);
  }
  VOICES[name](t, chord, degreeOf(value), holdOf(value) * 15 / Number(slider.value));
  accented = null;
}

function envelope(instrument, t, peak, duration, held) {
  const gain = ctx.createGain();
  const rise = Math.min(settings[instrument].attack * 0.15, duration / 2);
  if (rise) {
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(peak, t + rise);
  } else {
    gain.gain.setValueAtTime(peak, t);
  }
  if (held) gain.gain.setValueAtTime(peak, t + duration * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  gain.connect(target(instrument));
  return gain;
}

function value(instrument, param) {
  const points = INSTRUMENTS[instrument].params[param];
  const position = settings[instrument][param];
  const low = Math.min(Math.floor(position), points.length - 2);
  return points[low][1] + (points[low + 1][1] - points[low][1]) * (position - low);
}

function applyChain(name) {
  if (!shapers[name]) return;
  filters[name].frequency.value = 200 * Math.pow(100, settings[name].cutoff / 2);
  const amount = value(name, 'drive');
  shapers[name].curve = amount ? Float32Array.from({length: 1025}, (_, i) =>
    Math.tanh((i / 512 - 1) * amount) / Math.tanh(amount) / (1 + amount / 16)) : null;
}

const samples = {};
const loading = {};
const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const decoder = Offline ? new Offline(1, 1, 44100) : null;

function loadFile(file) {
  if (!loading[file]) {
    loading[file] = fetch('samples/' + file + '.mp3')
      .then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error(file)))
      .then(data => decoder.decodeAudioData(data))
      .then(buffer => {
        const first = buffer.getChannelData(0).findIndex(x => Math.abs(x) > 0.005);
        samples[file] = {buffer, offset: Math.max(0, first / buffer.sampleRate - 0.001)};
      })
      .catch(() => { delete loading[file]; });
  }
  return loading[file];
}

const loadSound = name => Promise.all(decoder ? Object.keys(soundOf(name).files || {}).map(loadFile) : []);
NAMES.forEach(loadSound);

function ready(name) {
  const sound = soundOf(name);
  return sound.files && Object.keys(sound.files).every(file => samples[file]) ? sound : null;
}

function nearest(sound, freq) {
  const distance = file => Math.abs(Math.log(freq / sound.files[file]));
  return Object.keys(sound.files).reduce((best, file) => distance(file) < distance(best) ? file : best);
}

function play(file, t, rate, duration, peak, filter, output, attack = 0, vibrato = 0) {
  const {buffer, offset} = samples[file];
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const length = Math.min(duration, (buffer.duration - offset) / rate);
  const gain = ctx.createGain();
  if (attack) {
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(peak, t + Math.min(attack, length * 0.5));
  } else {
    gain.gain.setValueAtTime(peak, t);
  }
  gain.gain.setValueAtTime(peak, t + length * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.5;
    const depth = ctx.createGain();
    depth.gain.value = rate * 0.012 * vibrato;
    lfo.connect(depth);
    depth.connect(source.playbackRate);
    lfo.start(t);
    lfo.stop(t + length);
  }
  source.connect(filter);
  filter.connect(gain);
  gain.connect(output);
  source.start(t, offset);
  source.stop(t + length);
}

function shaping(type, frequency, level = 0) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.gain.value = level;
  return filter;
}

function drum(instrument, sound, t) {
  const {length, tone, punch, attack} = settings[instrument];
  const open = sound.files['hihat-open'] !== undefined && length > 1.5;
  const file = open ? 'hihat-open' : Object.keys(sound.files)[0];
  const rate = value(instrument, 'pitch') / INSTRUMENTS[instrument].params.pitch[1][1];
  const natural = samples[file].buffer.duration / rate;
  const filter = sound.kind === 'kick' ? shaping('lowshelf', 120, (punch - 1) * 9) : shaping('highshelf', 3000, (tone - 1) * 14);
  play(file, t, rate, open ? 0.4 + (length - 1.5) * 1.2 : natural * (0.35 + 0.325 * length), sound.gain,
    filter, target(instrument), attack * 0.15);
}

function tuned(instrument, sound, t, freq, duration, output = target(instrument)) {
  const file = nearest(sound, freq);
  const {attack, vibrato} = settings[instrument];
  play(file, t, freq / sound.files[file], duration, sound.gain,
    shaping('lowpass', value(instrument, 'tone') * 4), output,
    sound.kind === 'wind' ? 0.02 + attack * 0.4 : attack * 0.15, sound.kind === 'wind' ? vibrato : 0);
}

function kick(t) {
  const sound = ready('kick');
  if (sound) return drum('kick', sound, t);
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
  const sound = ready('snare');
  if (sound) return drum('snare', sound, t);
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
  const sound = ready('hihat');
  if (sound) return drum('hihat', sound, t);
  metal('hihat', t, [1, 1.48, 1.8, 2.55, 2.63, 3.9], 0.4);
}

function cymbal(t) {
  const sound = ready('cymbal');
  if (sound) return drum('cymbal', sound, t);
  metal('cymbal', t, [1, 1.34, 1.72, 2.19, 2.83, 3.51, 4.27], 0.7);
}

function bass(t, chord, note, held) {
  const root = chord ? rootFrequency(chord, [28, 33, 40][Math.round(settings.bass.pitch)]) : value('bass', 'pitch');
  const freq = root * interval(chord, note);
  const length = held || value('bass', 'length');
  const sound = ready('bass');
  if (sound) return tuned('bass', sound, t, freq, held || length * 1.5);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = value('bass', 'tone');
  filter.connect(envelope('bass', t, 0.5, length, held));

  for (const [type, target] of [['sawtooth', filter], ['sine', envelope('bass', t, 0.8, length, held)]]) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(target);
    osc.start(t);
    osc.stop(t + length);
  }
}

function perc(t) {
  const sound = ready('perc');
  if (sound) return drum('perc', sound, t);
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

function burst(instrument, t, type, peak, duration) {
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = shaping(type, value(instrument, 'pitch'));
  filter.Q.value = value(instrument, 'tone');
  source.connect(filter);
  filter.connect(envelope(instrument, t, peak, duration));
  source.start(t);
  source.stop(t + duration);
}

function clap(t) {
  const sound = ready('clap');
  if (sound) return drum('clap', sound, t);
  for (const delay of [0, 0.012, 0.024]) burst('clap', t + delay, 'bandpass', 0.9, 0.02);
  burst('clap', t + 0.036, 'bandpass', 0.9, value('clap', 'length'));
}

function shaker(t) {
  const sound = ready('shaker');
  if (sound) return drum('shaker', sound, t);
  burst('shaker', t, 'highpass', 0.4, value('shaker', 'length'));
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
  padGate.connect(target('pad'));
  const sound = ready('pad');
  if (sound) {
    for (const ratio of [1, third, 1.498, 2]) tuned('pad', sound, t, freq * ratio, length, padGate);
    return;
  }
  const level = ctx.createGain();
  level.gain.setValueAtTime(0.001, t);
  level.gain.linearRampToValueAtTime(0.12, t + length * (0.25 + settings.pad.attack * 0.15));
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

function lead(t, chord, note, held, name = 'lead') {
  const root = chord ? rootFrequency(chord, [50, 62, 74][Math.round(settings[name].pitch)]) : value(name, 'pitch');
  const freq = root * interval(chord, note);
  const length = held || value(name, 'length');
  const sound = ready(name);
  if (sound) return tuned(name, sound, t, freq, held || length * 2.5);
  const level = ctx.createGain();
  level.gain.setValueAtTime(0.001, t);
  level.gain.linearRampToValueAtTime(0.28, t + 0.01 + Math.min(settings[name].attack * 0.15, length / 2));
  if (held) level.gain.setValueAtTime(0.28, t + length * 0.6);
  level.gain.exponentialRampToValueAtTime(0.001, t + length);
  level.connect(target(name));
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = value(name, 'tone');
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

const lead2 = (t, chord, note, held) => lead(t, chord, note, held, 'lead2');

const VOICES = {snare, kick, hihat, cymbal, bass, perc, clap, shaker, pad, lead, lead2};

const RATE = 44100;
const TAIL = 3;

async function renderSong(blocks, harmony, bpm, swing) {
  await Promise.all(NAMES.map(loadSound));
  const step = 15 / bpm;
  const steps = blocks.reduce((sum, block) => sum + (block.length || STEPS) * (block.repeat || 1), 0);
  const live = {ctx, master, noise, output, reverb, echo, padGate};
  const graphs = [buses, analysers, inputs, shapers, filters, routes, panners, sends];
  const kept = graphs.map(graph => ({...graph}));
  let rendering = null;
  try {
    ctx = new Offline(2, Math.ceil((steps * step + TAIL) * RATE), RATE);
    padGate = null;
    graphs.forEach(graph => Object.keys(graph).forEach(key => delete graph[key]));
    buildGraph();
    let time = 0;
    for (const block of blocks) {
      for (let pass = 0; pass < (block.repeat || 1); pass++) {
        for (let i = 0; i < (block.length || STEPS); i++, time += step) {
          const chord = harmony ? chordAt(harmony, i) : null;
          const late = i % 2 ? step * swing / 200 : 0;
          for (const name of NAMES) if (block.grid[name][i]) voice(name, time + late, chord, block.grid[name][i]);
        }
      }
    }
    releasePad(time);
    rendering = ctx.startRendering();
  } finally {
    ({ctx, master, noise, output, reverb, echo, padGate} = live);
    graphs.forEach((graph, i) => {
      Object.keys(graph).forEach(key => delete graph[key]);
      Object.assign(graph, kept[i]);
    });
  }
  return rendering;
}

function wavOf(buffer) {
  const channels = [0, 1].map(channel => buffer.getChannelData(channel));
  const size = buffer.length * 4;
  const view = new DataView(new ArrayBuffer(44 + size));
  const text = (at, word) => [...word].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, size, true);
  for (let i = 0, at = 44; i < buffer.length; i++) {
    for (const data of channels) {
      view.setInt16(at, Math.max(-1, Math.min(1, data[i])) * 32767, true);
      at += 2;
    }
  }
  return new Blob([view], {type: 'audio/wav'});
}
