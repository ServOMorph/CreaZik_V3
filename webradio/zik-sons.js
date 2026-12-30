'use strict';

const settings = Object.fromEntries(NAMES.map(name => [name, {pitch: 1, length: 1, tone: 1, drive: 0, synth: 0}]));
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

const SAMPLES = {
  kick: {kick: 0},
  snare: {snare: 0},
  hihat: {hihat: 0, 'hihat-open': 0},
  cymbal: {cymbal: 0},
  bass: {'bass-c2': 65.4},
  perc: {perc: 0},
  pad: {'organ-c3': 130.8, 'organ-c4': 261.6},
  lead: {'piano-c4': 261.6, 'piano-g4': 392, 'piano-d5': 587.3, 'piano-a5': 880, 'piano-c6': 1046.5},
};
const samples = {};

function loadSamples() {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Offline) return;
  const decoder = new Offline(1, 1, 44100);
  for (const file of NAMES.flatMap(name => Object.keys(SAMPLES[name]))) {
    fetch('samples/' + file + '.mp3')
      .then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error(file)))
      .then(data => decoder.decodeAudioData(data))
      .then(buffer => {
        const first = buffer.getChannelData(0).findIndex(x => Math.abs(x) > 0.005);
        samples[file] = {buffer, offset: Math.max(0, first / buffer.sampleRate - 0.001)};
      })
      .catch(() => {});
  }
}
loadSamples();

const real = name => !settings[name].synth && Object.keys(SAMPLES[name]).every(file => samples[file]);

function nearest(instrument, freq) {
  const distance = file => Math.abs(Math.log(freq / SAMPLES[instrument][file]));
  return Object.keys(SAMPLES[instrument]).reduce((best, file) => distance(file) < distance(best) ? file : best);
}

function play(file, t, rate, duration, peak, filter, output) {
  const {buffer, offset} = samples[file];
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const length = Math.min(duration, (buffer.duration - offset) / rate);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, t);
  gain.gain.setValueAtTime(peak, t + length * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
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

function drum(instrument, t, peak, file = instrument, duration) {
  const rate = value(instrument, 'pitch') / INSTRUMENTS[instrument].params.pitch[1][1];
  const natural = samples[file].buffer.duration / rate;
  play(file, t, rate, duration || natural * (0.35 + 0.325 * settings[instrument].length), peak,
    shaping('highshelf', 3000, (settings[instrument].tone - 1) * 14), inputs[instrument]);
}

function tuned(instrument, t, freq, duration, peak, output = inputs[instrument]) {
  const file = nearest(instrument, freq);
  play(file, t, freq / SAMPLES[instrument][file], duration, peak,
    shaping('lowpass', value(instrument, 'tone') * 4), output);
}

function kick(t) {
  if (real('kick')) return drum('kick', t, 0.6);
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
  if (real('snare')) return drum('snare', t, 0.7);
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
  if (real('hihat')) {
    const open = settings.hihat.length - 1.5;
    return open > 0 ? drum('hihat', t, 0.7, 'hihat-open', 0.4 + open * 1.2) : drum('hihat', t, 0.7);
  }
  metal('hihat', t, [1, 1.48, 1.8, 2.55, 2.63, 3.9], 0.4);
}

function cymbal(t) {
  if (real('cymbal')) return drum('cymbal', t, 1);
  metal('cymbal', t, [1, 1.34, 1.72, 2.19, 2.83, 3.51, 4.27], 0.7);
}

function bass(t, chord, note) {
  const root = chord ? rootFrequency(chord, [28, 33, 40][Math.round(settings.bass.pitch)]) : value('bass', 'pitch');
  const freq = root * interval(chord, note);
  const length = value('bass', 'length');
  if (real('bass')) return tuned('bass', t, freq, length * 1.5, 0.7);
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
  if (real('perc')) return drum('perc', t, 0.5);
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
  if (real('pad')) {
    for (const ratio of [1, third, 1.498, 2]) tuned('pad', t, freq * ratio, length, 0.1, padGate);
    return;
  }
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
  if (real('lead')) return tuned('lead', t, freq, length * 2.5, 0.45);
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
