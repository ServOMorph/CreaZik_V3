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
  let timer = null, nextTime = 0, beat = 0, pending = [];

  function setBpm(value) {
    slider.value = value;
    $('bpmValue').textContent = slider.value + ' BPM';
  }

  function light(sound) {
    $('stepSound').classList.toggle('on', sound === true);
    $('stepRest').classList.toggle('on', sound === false);
  }

  function schedule() {
    while (nextTime < ctx.currentTime + 0.1) {
      const sound = beat % 2 === 0;
      if (sound) snare(nextTime);
      pending.push(setTimeout(() => light(sound), Math.max(0, (nextTime - ctx.currentTime) * 1000)));
      if (pending.length > 8) pending.shift();
      nextTime += 60 / Number(slider.value);
      beat++;
    }
  }

  function stopLoop() {
    clearInterval(timer);
    timer = null;
    pending.forEach(clearTimeout);
    pending = [];
    light(null);
    $('loopBtn').setAttribute('aria-pressed', 'false');
    $('loopBtn').textContent = 'Lancer la boucle';
  }

  function startLoop() {
    audio();
    beat = 0;
    nextTime = ctx.currentTime + 0.05;
    timer = setInterval(schedule, 25);
    schedule();
    $('loopBtn').setAttribute('aria-pressed', 'true');
    $('loopBtn').textContent = 'Arrêter la boucle';
  }

  $('loopBtn').addEventListener('click', () => timer ? stopLoop() : startLoop());
  slider.addEventListener('input', () => setBpm(slider.value));
  $('bpmDown').addEventListener('click', () => setBpm(Number(slider.value) - 5));
  $('bpmUp').addEventListener('click', () => setBpm(Number(slider.value) + 5));
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) stopLoop(); });
  setBpm(slider.value);
})();
