(() => {
  'use strict';

  const INSTRUMENTS = {
    snare: {
      label: 'Caisse claire',
      params: {
        pitch: [['Grave', 140], ['Médium', 185], ['Aiguë', 260]],
        length: [['Courte', 0.11], ['Moyenne', 0.22], ['Longue', 0.45]],
        tone: [['Mate', 900], ['Claire', 1800], ['Brillante', 3800]],
      },
    },
    kick: {
      label: 'Kick',
      params: {
        pitch: [['Grave', 45], ['Médium', 58], ['Aigu', 75]],
        length: [['Court', 0.18], ['Moyen', 0.35], ['Long', 0.7]],
        tone: [['Rond', 0], ['Net', 0.25], ['Claquant', 0.6]],
      },
    },
  };
  const NAMES = Object.keys(INSTRUMENTS);
  const settings = {snare: {pitch: 1, length: 1, tone: 1}, kick: {pitch: 1, length: 1, tone: 1}};
  let current = 'snare';
  let armed = null;
  const $ = id => document.getElementById(id);
  let ctx = null, master = null, noise = null;
  const volumes = {snare: 100, kick: 100};
  const buses = {};

  function audio() {
    if (!ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createDynamicsCompressor();
      master.connect(ctx.destination);
      for (const name of Object.keys(volumes)) {
        buses[name] = ctx.createGain();
        buses[name].gain.value = volumes[name] / 100;
        buses[name].connect(master);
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
    gain.connect(buses[instrument]);
    return gain;
  }

  function value(instrument, param) {
    return INSTRUMENTS[instrument].params[param][settings[instrument][param]][1];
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

  const VOICES = {snare, kick};

  function hit() {
    audio();
    VOICES[current](ctx.currentTime);
    const pad = $('pad');
    pad.classList.add('hit');
    setTimeout(() => pad.classList.remove('hit'), 90);
  }

  $('pad').addEventListener('pointerdown', hit);
  $('pad').addEventListener('click', e => { if (e.detail === 0) hit(); });

  function showSettings() {
    for (const button of document.querySelectorAll('.tweak')) {
      const name = button.dataset.param;
      button.querySelector('strong').textContent = INSTRUMENTS[current].params[name][settings[current][name]][0];
    }
  }

  for (const button of document.querySelectorAll('.tweak')) {
    const name = button.dataset.param;
    button.addEventListener('click', () => {
      settings[current][name] = (settings[current][name] + 1) % INSTRUMENTS[current].params[name].length;
      showSettings();
      if (!timer) hit();
    });
  }

  const slider = $('bpm');
  let timer = null, mode = null, nextTime = 0, beat = 0, pending = [];

  function setBpm(value) {
    slider.value = value;
    $('bpmValue').textContent = slider.value + ' BPM';
  }

  function light(sound) {
    $('stepSound').classList.toggle('on', sound === true);
    $('stepRest').classList.toggle('on', sound === false);
  }

  const STEPS = 16;
  const STORE = 'zik.patterns';
  const MODES = {
    loop: {button: 'loopBtn', idle: 'Lancer la boucle', busy: 'Arrêter la boucle'},
    pattern: {button: 'playBtn', idle: 'Jouer le pattern', busy: 'Arrêter le pattern', icon: true},
  };
  const tracks = {snare: new Array(STEPS).fill(false), kick: new Array(STEPS).fill(false)};
  const cells = {};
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
      if (!timer) hit();
    });
    const line = document.createElement('div');
    line.className = 'line';
    const listen = document.createElement('button');
    listen.type = 'button';
    listen.className = 'listen';
    listen.dataset.track = name;
    listen.setAttribute('aria-label', 'Écouter : ' + INSTRUMENTS[name].label);
    listen.appendChild(document.createElement('span'));
    listen.addEventListener('click', () => {
      select(name);
      audio();
      VOICES[name](ctx.currentTime);
    });
    const config = document.createElement('button');
    config.type = 'button';
    config.className = 'config';
    config.dataset.track = name;
    config.textContent = 'Réglages';
    config.setAttribute('aria-label', 'Réglages du son : ' + INSTRUMENTS[name].label);
    config.addEventListener('click', () => openSound(name));
    const head = document.createElement('div');
    head.className = 'head';
    head.append(label, listen, config);
    $('grid').append(head, line);
    cells[name] = Array.from({length: STEPS}, (_, i) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = Math.floor(i / 4) % 2 ? 'cell odd' : 'cell';
      cell.dataset.track = name;
      cell.textContent = i + 1;
      cell.addEventListener('click', () => {
        tracks[name][i] = !tracks[name][i];
        select(name);
        if (tracks[name][i] && !timer) hit();
      });
      line.appendChild(cell);
      return cell;
    });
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
    for (const name of NAMES) cells[name].forEach((cell, i) => cell.setAttribute('aria-pressed', String(tracks[name][i])));
  }

  function playhead(index) {
    for (const name of NAMES) cells[name].forEach((cell, i) => cell.classList.toggle('current', i === index));
  }

  function select(instrument) {
    current = instrument;
    for (const button of document.querySelectorAll('.instruments button')) {
      button.setAttribute('aria-pressed', String(button.dataset.instrument === instrument));
    }
    for (const label of document.querySelectorAll('.track')) label.classList.toggle('active', label.dataset.track === instrument);
    $('pad').textContent = INSTRUMENTS[instrument].label;
    $('pad').classList.toggle('kick', instrument === 'kick');
    showSettings();
    showSteps();
  }

  for (const button of document.querySelectorAll('.instruments button')) {
    button.addEventListener('click', () => {
      disarm();
      select(button.dataset.instrument);
      if (!timer) hit();
    });
  }
  select(current);

  function schedule() {
    while (nextTime < ctx.currentTime + 0.1) {
      const step = beat % STEPS;
      const sound = beat % 2 === 0;
      if (mode === 'loop') {
        if (sound) VOICES[current](nextTime);
      } else {
        for (const name of NAMES) if (tracks[name][step]) VOICES[name](nextTime);
      }
      const show = mode === 'loop' ? () => light(sound) : () => playhead(step);
      pending.push(setTimeout(show, Math.max(0, (nextTime - ctx.currentTime) * 1000)));
      if (pending.length > 8) pending.shift();
      nextTime += (mode === 'loop' ? 60 : 15) / Number(slider.value);
      beat++;
    }
  }

  function showButton(pressed) {
    const {button, idle, busy, icon} = MODES[mode];
    const text = pressed ? busy : idle;
    $(button).setAttribute('aria-pressed', String(pressed));
    if (icon) $(button).setAttribute('aria-label', text);
    else $(button).textContent = text;
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    pending.forEach(clearTimeout);
    pending = [];
    light(null);
    playhead(-1);
    showButton(false);
    mode = null;
  }

  function start(next) {
    stop();
    audio();
    mode = next;
    beat = 0;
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
    if (buses[name]) buses[name].gain.value = value / 100;
  }

  for (const name of NAMES) {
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
    input.addEventListener('input', () => setVolume(name, Number(input.value)));
    input.addEventListener('change', () => { if (!timer) { audio(); VOICES[name](ctx.currentTime); } });
    row.append(title, input, output);
    $('mixer').appendChild(row);
    sliders[name] = input;
    outputs[name] = output;
    setVolume(name, volumes[name]);
  }

  $('mixerBtn').addEventListener('click', () => {
    const open = $('mixer').hidden;
    $('mixer').hidden = !open;
    $('mixerBtn').setAttribute('aria-expanded', String(open));
  });

  $('filesBtn').addEventListener('click', () => {
    say('');
    renderPatterns();
    $('filesDialog').showModal();
  });
  $('filesClose').addEventListener('click', () => $('filesDialog').close());
  $('filesDialog').addEventListener('close', disarm);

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
    button.dataset.label = button.textContent;
    button.textContent = label;
    return false;
  }

  function disarm() {
    if (armed) armed.textContent = armed.dataset.label;
    armed = null;
  }

  function loadPattern(pattern) {
    const saved = pattern.tracks || {snare: pattern.steps};
    const sounds = pattern.tracks ? pattern.settings : {snare: pattern.settings};
    for (const name of NAMES) {
      for (let i = 0; i < STEPS; i++) tracks[name][i] = Boolean(saved[name]) && saved[name][i] === true;
      for (const param of Object.keys(settings[name])) {
        const index = sounds && sounds[name] && sounds[name][param];
        if (INSTRUMENTS[name].params[param][index]) settings[name][param] = index;
      }
    }
    for (const name of NAMES) {
      const volume = pattern.volumes && pattern.volumes[name];
      setVolume(name, Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) : 100);
    }
    showSettings();
    showSteps();
    if (pattern.bpm) setBpm(pattern.bpm);
    $('patternName').value = pattern.name;
    $('filesDialog').close();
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
    if (!NAMES.some(name => tracks[name].includes(true))) return say('La grille est vide.');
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
    for (const name of NAMES) tracks[name].fill(false);
    showSteps();
    $('patternName').value = '';
    say('');
  });

  for (const tab of document.querySelectorAll('.tabs button')) {
    tab.addEventListener('click', () => {
      stop();
      document.querySelector('.instruments').hidden = tab.dataset.view === 'patternView';
      for (const other of document.querySelectorAll('.tabs button')) {
        other.setAttribute('aria-pressed', String(other === tab));
        $(other.dataset.view).hidden = other !== tab;
      }
    });
  }
  renderPatterns();

  $('loopBtn').addEventListener('click', () => mode === 'loop' ? stop() : start('loop'));
  $('playBtn').addEventListener('click', () => mode === 'pattern' ? stop() : start('pattern'));
  slider.addEventListener('input', () => setBpm(slider.value));
  $('bpmDown').addEventListener('click', () => setBpm(Number(slider.value) - 5));
  $('bpmUp').addEventListener('click', () => setBpm(Number(slider.value) + 5));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  setBpm(slider.value);
})();
