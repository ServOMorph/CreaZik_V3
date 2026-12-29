(() => {
  'use strict';

  const PARAMS = {
    pitch: [['Grave', 140], ['Médium', 185], ['Aiguë', 260]],
    length: [['Courte', 0.11], ['Moyenne', 0.22], ['Longue', 0.45]],
    tone: [['Mate', 900], ['Claire', 1800], ['Brillante', 3800]],
  };
  const settings = {pitch: 1, length: 1, tone: 1};
  const $ = id => document.getElementById(id);
  let ctx = null, master = null, noise = null;

  function audio() {
    if (!ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createDynamicsCompressor();
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }

  function envelope(t, peak, duration) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    gain.connect(master);
    return gain;
  }

  function snare(t) {
    const freq = PARAMS.pitch[settings.pitch][1];
    const length = PARAMS.length[settings.length][1];
    const cutoff = PARAMS.tone[settings.tone][1];

    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    filter.connect(envelope(t, 0.8, length));
    source.start(t);
    source.stop(t + length);

    for (const [ratio, peak] of [[1, 0.7], [1.78, 0.35]]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * ratio * 1.6, t);
      osc.frequency.exponentialRampToValueAtTime(freq * ratio, t + 0.03);
      osc.connect(envelope(t, peak, length * 0.6));
      osc.start(t);
      osc.stop(t + length);
    }
  }

  function hit() {
    audio();
    snare(ctx.currentTime);
    const pad = $('pad');
    pad.classList.add('hit');
    setTimeout(() => pad.classList.remove('hit'), 90);
  }

  $('pad').addEventListener('pointerdown', hit);
  $('pad').addEventListener('click', e => { if (e.detail === 0) hit(); });

  for (const button of document.querySelectorAll('.tweak')) {
    const name = button.dataset.param;
    const label = button.querySelector('strong');
    label.textContent = PARAMS[name][settings[name]][0];
    button.addEventListener('click', () => {
      settings[name] = (settings[name] + 1) % PARAMS[name].length;
      label.textContent = PARAMS[name][settings[name]][0];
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
    pattern: {button: 'playBtn', idle: 'Jouer le pattern', busy: 'Arrêter le pattern'},
  };
  const steps = new Array(STEPS).fill(false);
  const cells = steps.map((_, i) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = Math.floor(i / 4) % 2 ? 'cell odd' : 'cell';
    cell.textContent = i + 1;
    cell.setAttribute('aria-pressed', 'false');
    cell.addEventListener('click', () => {
      setStep(i, !steps[i]);
      if (steps[i] && !timer) hit();
    });
    $('grid').appendChild(cell);
    return cell;
  });

  function setStep(i, on) {
    steps[i] = on;
    cells[i].setAttribute('aria-pressed', String(on));
  }

  function playhead(index) {
    cells.forEach((cell, i) => cell.classList.toggle('current', i === index));
  }

  function schedule() {
    while (nextTime < ctx.currentTime + 0.1) {
      const step = beat % STEPS;
      const sound = mode === 'loop' ? beat % 2 === 0 : steps[step];
      if (sound) snare(nextTime);
      const show = mode === 'loop' ? () => light(sound) : () => playhead(step);
      pending.push(setTimeout(show, Math.max(0, (nextTime - ctx.currentTime) * 1000)));
      if (pending.length > 8) pending.shift();
      nextTime += (mode === 'loop' ? 60 : 15) / Number(slider.value);
      beat++;
    }
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    pending.forEach(clearTimeout);
    pending = [];
    light(null);
    playhead(-1);
    $(MODES[mode].button).setAttribute('aria-pressed', 'false');
    $(MODES[mode].button).textContent = MODES[mode].idle;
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
    $(MODES[mode].button).setAttribute('aria-pressed', 'true');
    $(MODES[mode].button).textContent = MODES[mode].busy;
  }

  function readPatterns() {
    const list = JSON.parse(localStorage.getItem(STORE) || '[]');
    return list.filter(p => p && typeof p.name === 'string' && Array.isArray(p.steps));
  }

  function writePatterns(list) {
    localStorage.setItem(STORE, JSON.stringify(list));
  }

  function say(text) {
    $('message').textContent = text;
  }

  let armed = null;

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

  function showSettings() {
    for (const button of document.querySelectorAll('.tweak')) {
      const name = button.dataset.param;
      button.querySelector('strong').textContent = PARAMS[name][settings[name]][0];
    }
  }

  function loadPattern(pattern) {
    for (let i = 0; i < STEPS; i++) setStep(i, pattern.steps[i] === true);
    for (const name of Object.keys(PARAMS)) {
      const value = pattern.settings && pattern.settings[name];
      if (PARAMS[name][value]) settings[name] = value;
    }
    showSettings();
    if (pattern.bpm) setBpm(pattern.bpm);
    $('patternName').value = pattern.name;
    say('Pattern « ' + pattern.name + ' » chargé.');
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
    if (!steps.includes(true)) return say('La grille est vide.');
    try {
      const patterns = readPatterns();
      const index = patterns.findIndex(p => p.name === name);
      if (index >= 0 && !confirmTwice($('recBtn'), 'Remplacer ?')) return;
      disarm();
      const pattern = {name, steps: steps.slice(), bpm: Number(slider.value), settings: {...settings}};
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
    for (let i = 0; i < STEPS; i++) setStep(i, false);
    $('patternName').value = '';
    say('');
  });

  for (const tab of document.querySelectorAll('.tabs button')) {
    tab.addEventListener('click', () => {
      stop();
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
