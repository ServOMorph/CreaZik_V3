'use strict';

let current = 'snare';
const rolls = Object.fromEntries(MELODIC.map(name => [name, {notes: [], tabs: [], open: false, page: 0, writing: false, cursor: 0, hold: 0}]));
let rollStep = -1, stepAt = 0;
let armed = null;
function showSettings() {
  const sound = soundOf(current);
  const mine = currentOwn();
  $('soundName').textContent = mine ? mine.name : sound.label;
  const knobs = knobsOf(sound.kind);
  document.querySelectorAll('.tweak').forEach((knob, i) => {
    knob.hidden = !knobs[i];
    if (!knobs[i]) return;
    const [name, label, words] = knobs[i];
    const position = settings[current][name];
    const word = words ? words[Math.round(position)] : INSTRUMENTS[current].params[name][Math.round(position)][0];
    const percent = Math.round(position * 50);
    knob.dataset.param = name;
    knob.setAttribute('aria-label', label);
    knob.querySelector('span').textContent = label;
    knob.querySelector('strong').textContent = word;
    knob.querySelector('small').textContent = percent + ' %';
    knob.setAttribute('aria-valuenow', String(percent));
    knob.setAttribute('aria-valuetext', word + ', ' + percent + ' %');
    knob.querySelector('.knob').style.transform = 'rotate(' + (position - 1) * 135 + 'deg)';
  });
}

const soundMemory = {};
function showList(open) {
  $('soundList').hidden = !open;
  document.querySelector('.tweaks').hidden = open;
  $('soundForm').hidden = open;
  $('soundMessage').textContent = '';
  disarm();
  $('soundPick').setAttribute('aria-expanded', String(open));
}

function chooseSound(id) {
  const name = current;
  soundMemory[name + ':' + settings[name].sound] = {...settings[name]};
  Object.assign(settings[name], soundMemory[name + ':' + id] || {...DEFAULT_SOUND, sound: id});
  applyChain(name);
  showSettings();
  showList(false);
  loadSound(name).then(() => { if (!timer && current === name) hit(); });
}

function ownSounds() {
  try {
    return readSounds().filter(entry => entry.instrument === current);
  } catch (e) {
    return [];
  }
}

function currentOwn() {
  return ownSounds().find(entry => Object.keys(entry.settings).every(key => entry.settings[key] === settings[current][key]));
}

function useSound(entry) {
  const name = current;
  Object.assign(settings[name], entry.settings);
  applyChain(name);
  showSettings();
  showList(false);
  loadSound(name).then(() => { if (!timer && current === name) hit(); });
}

function ownRow(entry) {
  const row = document.createElement('div');
  row.className = 'mine';
  const use = document.createElement('button');
  use.type = 'button';
  use.dataset.mine = entry.name;
  use.textContent = entry.name;
  use.setAttribute('aria-pressed', String(currentOwn()?.name === entry.name));
  use.addEventListener('click', () => useSound(entry));
  const forget = document.createElement('button');
  forget.type = 'button';
  forget.className = 'forget';
  forget.setAttribute('aria-label', 'Supprimer ' + entry.name);
  forget.innerHTML = TRASH + '<small></small>';
  forget.addEventListener('click', () => {
    if (!confirmTwice(forget, 'Sûr ?')) return;
    armed = null;
    try {
      writeSounds(readSounds().filter(s => s.instrument !== entry.instrument || s.name !== entry.name));
      row.remove();
      showSettings();
    } catch (e) {
      $('soundMessage').textContent = 'Suppression impossible sur ce téléphone.';
    }
  });
  row.append(use, forget);
  return row;
}

$('soundForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('soundSaveName').value.trim();
  const tell = text => { $('soundMessage').textContent = text; };
  if (!name) return tell('Donnez un nom au son.');
  try {
    const list = readSounds();
    const index = list.findIndex(s => s.instrument === current && s.name === name);
    if (index >= 0 && !confirmTwice($('soundSave'), 'Remplacer ?')) return;
    disarm();
    const entry = {instrument: current, name, settings: {...settings[current]}};
    if (index >= 0) list[index] = entry;
    else list.push(entry);
    writeSounds(list);
    $('soundSaveName').value = '';
    $('soundSaveName').blur();
    showSettings();
    tell('Son « ' + name + ' » gardé.');
  } catch (err) {
    tell('Enregistrement impossible sur ce téléphone.');
  }
});
$('soundSaveName').addEventListener('input', disarm);

$('soundPick').addEventListener('click', () => {
  if (!$('soundList').hidden) return showList(false);
  $('soundList').replaceChildren(...ownSounds().map(ownRow), ...SOUNDS[current].map(sound => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.sound = sound.id;
    button.textContent = sound.label;
    button.setAttribute('aria-pressed', String(!currentOwn() && sound === soundOf(current)));
    button.addEventListener('click', () => chooseSound(sound.id));
    return button;
  }));
  showList(true);
});

function setParam(name, position) {
  const next = Math.round(Math.min(2, Math.max(0, position)) * 100) / 100;
  if (settings[current][name] === next) return false;
  settings[current][name] = next;
  if (name === 'drive' || name === 'cutoff') applyChain(current);
  showSettings();
  return true;
}

for (const knob of document.querySelectorAll('.tweak')) {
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
      const name = knob.dataset.param;
      if (setParam(name, settings[current][name] + turn / 135)) changed = true;
    }
    last = angle;
  });
  for (const type of ['pointerup', 'pointercancel']) knob.addEventListener(type, release);
  knob.addEventListener('keydown', e => {
    const step = {ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, Home: -2, End: 2}[e.key];
    if (!step) return;
    e.preventDefault();
    const name = knob.dataset.param;
    if (setParam(name, settings[current][name] + step) && !timer) hit();
  });
}

const cells = {};

function holdable(button, tap, hold) {
  let press = null, held = false;
  const act = () => {
    clearTimeout(press);
    if (held) return;
    held = true;
    hold();
  };
  button.addEventListener('pointerdown', e => {
    clearTimeout(press);
    held = false;
    if (e.button === 0) press = setTimeout(act, 450);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(type, () => clearTimeout(press));
  button.addEventListener('contextmenu', e => {
    e.preventDefault();
    act();
  });
  button.addEventListener('click', e => {
    if (held && e.detail !== 0) return;
    tap();
  });
}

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
    holdable(cell, () => {
      tracks[name][i] = !tracks[name][i];
      sync();
      select(name);
      if (tracks[name][i] && !timer) hit(i);
      showRoll();
    }, () => {
      tracks[name][i] = nextLevel(tracks[name][i]);
      sync();
      select(name);
      if (!timer) hit(i, tracks[name][i]);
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
  showList(false);
  $('soundTitle').textContent = INSTRUMENTS[name].label;
  dialog.showModal();
}
$('soundClose').addEventListener('click', () => $('soundDialog').close());

function showSteps() {
  for (const name of NAMES) cells[name].forEach((cell, i) => {
    cell.setAttribute('aria-pressed', String(Boolean(tracks[name][i])));
    cell.dataset.level = levelOf(tracks[name][i]);
  });
  showRoll();
}

function playhead(index) {
  for (const name of NAMES) cells[name].forEach((cell, i) => cell.classList.toggle('current', i === index));
  rollStep = index;
  stepAt = performance.now();
  for (const roll of Object.values(rolls)) if (roll.open && index >= 0) roll.page = Math.floor(index / 16);
  showRoll();
}

const degreeAt = (name, step) => tracks[name][step] ? degreeOf(tracks[name][step]) : 0;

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
  tracks[name][step] = degree ? noteValue(degree, 0, rolls[name].hold) : false;
  sync();
  select(name);
  if (!timer) moveCursor(name, rolls[name].hold || 1);
  return step;
}

function playKey(name, degree) {
  select(name);
  const roll = rolls[name];
  const step = roll.writing ? writeNote(name, degree) : timer && rollStep >= 0 ? rollStep : roll.page * 16;
  hit(step, noteValue(degree, 0, roll.hold));
}

function showRoll() {
  const pages = $('grid').classList.contains('short') ? 2 : 4;
  for (const [name, roll] of Object.entries(rolls)) {
    if (roll.page >= pages) roll.page = 0;
    for (const note of roll.notes) {
      const step = roll.page * 16 + Number(note.dataset.column);
      const on = degreeAt(name, step) === Number(note.dataset.degree);
      note.setAttribute('aria-pressed', String(on));
      note.dataset.level = on ? levelOf(tracks[name][step]) : 0;
      let from = step;
      while (from > 0 && !tracks[name][from]) from--;
      note.toggleAttribute('data-tail', from < step && step - from < holdOf(tracks[name][from])
        && degreeAt(name, from) === Number(note.dataset.degree));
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
      holdable(note, () => {
        const step = state.page * 16 + column;
        const same = degreeAt(name, step) === degree;
        state.cursor = step;
        tracks[name][step] = same ? false : noteValue(degree, 0, state.hold);
        sync();
        select(name);
        if (!same && !timer) hit(step, tracks[name][step]);
      }, () => {
        const step = state.page * 16 + column;
        const same = degreeAt(name, step) === degree;
        state.cursor = step;
        const old = tracks[name][step];
        tracks[name][step] = noteValue(degree, same ? [2, 0, 1][levelOf(old)] : 2, same ? holdOf(old) : state.hold);
        sync();
        select(name);
        if (!timer) hit(step, tracks[name][step]);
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
  add('hold', 'Durée : auto', 'Durée des notes posées', button => {
    state.hold = HOLDS[(HOLDS.indexOf(state.hold) + 1) % HOLDS.length];
    button.textContent = 'Durée : ' + (state.hold ? state.hold + ' pas' : 'auto');
  });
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

const sliders = {};
const outputs = {};
const meters = {};
const samplesBuffer = new Float32Array(2048);
const FLOOR = -48, CEIL = 6;
const height = db => Math.min(100, Math.max(0, (db - FLOOR) / (CEIL - FLOOR) * 100));
let metering = null;

function setVolume(name, value) {
  volumes[name] = value;
  sliders[name].value = value;
  outputs[name].textContent = value + ' %';
  if (name === 'total') {
    if (output) output.gain.value = HEADROOM * value / 100;
    return;
  }
  if (buses[name]) buses[name].gain.value = GROUPS[name] || audible(name) ? value / 100 : 0;
  if (GROUPS[name]) members(name).forEach(applySends);
}

function boost(name) {
  if (volumes[name] < 100) {
    setVolume(name, Math.min(100, volumes[name] + 5));
  } else {
    const peers = GROUPS[name] ? CHANNELS.filter(other => !(INSTRUMENTS[other] && INSTRUMENTS[other].group)) : NAMES;
    for (const other of peers) {
      if (other !== name) setVolume(other, Math.round(volumes[other] * 0.9));
    }
  }
  resetPeaks();
  saveMix();
  preview(name);
}

function preview(name) {
  if (!timer) { audio(); VOICES[GROUPS[name] ? members(name)[0] : name](ctx.currentTime); }
}

function showPeak(name) {
  const meter = meters[name];
  const db = 20 * Math.log10(meter.peak);
  meter.line.hidden = !meter.peak;
  meter.line.style.bottom = 'calc(' + height(db) + '% - 2px)';
  meter.text.textContent = meter.peak ? (db > 0 ? '+' : '') + db.toFixed(1) + ' dB' : '– dB';
  meter.channel.classList.toggle('clipped', name === 'total' && meter.peak >= 1);
}

function resetPeaks() {
  for (const name of Object.keys(meters)) {
    meters[name].peak = 0;
    showPeak(name);
  }
}

function measure() {
  metering = $('mixer').hidden ? null : requestAnimationFrame(measure);
  if (!ctx) return;
  for (const [name, meter] of Object.entries(meters)) {
    analysers[name].getFloatTimeDomainData(samplesBuffer);
    let top = 0;
    for (const x of samplesBuffer) top = Math.max(top, Math.abs(x));
    meter.fall = Math.max(top, meter.fall * 0.9);
    meter.level.style.clipPath = 'inset(' + (100 - height(20 * Math.log10(meter.fall))) + '% 0 0 0)';
    if (top > meter.peak && top > 0.001) {
      meter.peak = top;
      showPeak(name);
    }
  }
}

function channel(name, label, parent = $('mixer')) {
  const box = document.createElement('div');
  box.className = 'channel';
  box.dataset.track = name;
  const title = document.createElement('span');
  title.textContent = label;
  const fader = document.createElement('div');
  fader.className = 'fader';
  const meter = document.createElement('button');
  meter.type = 'button';
  meter.className = 'meter';
  meter.tabIndex = -1;
  meter.setAttribute('aria-label', 'Effacer les pics');
  const level = document.createElement('i');
  level.className = 'level';
  const zero = document.createElement('i');
  zero.className = 'zero';
  zero.style.bottom = height(0) + '%';
  const line = document.createElement('i');
  line.className = 'peak';
  meter.append(level, zero, line);
  meter.addEventListener('click', resetPeaks);
  fader.appendChild(meter);
  const text = document.createElement('button');
  text.type = 'button';
  text.className = 'peakdb';
  text.title = 'Pic le plus fort, toucher pour effacer';
  text.addEventListener('click', resetPeaks);
  box.append(title, fader, text);
  parent.appendChild(box);
  meters[name] = {channel: box, level, line, text, peak: 0, fall: 0};
  showPeak(name);
  return {box, fader};
}

const panels = {};

function strip(name, label, parent) {
  volumes[name] = 100;
  const {box, fader} = channel(name, label, parent);
  const input = document.createElement('input');
  input.type = 'range';
  input.min = 0;
  input.max = 100;
  input.step = 1;
  input.dataset.track = name;
  input.setAttribute('aria-label', 'Volume : ' + label);
  const output = document.createElement('output');
  input.addEventListener('input', () => {
    setVolume(name, Number(input.value));
    saveMix();
  });
  input.addEventListener('change', () => preview(name));
  fader.appendChild(input);
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'boost';
  more.dataset.track = name;
  more.textContent = '+';
  more.title = 'Pousser cette piste';
  more.setAttribute('aria-label', 'Pousser la piste : ' + label);
  more.addEventListener('click', () => boost(name));
  box.append(output, more);
  sliders[name] = input;
  outputs[name] = output;
  setVolume(name, volumes[name]);
  return box;
}

for (const [group, label] of Object.entries(GROUPS)) {
  const box = strip(group, label);
  box.classList.add('bus');
  const panel = document.createElement('div');
  panel.className = 'members';
  panel.id = 'members-' + group;
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Instruments du groupe ' + label);
  panel.hidden = true;
  const unfold = document.createElement('button');
  unfold.type = 'button';
  unfold.className = 'unfold';
  unfold.dataset.group = group;
  unfold.title = 'Voir les instruments du groupe';
  unfold.setAttribute('aria-label', unfold.title + ' ' + label);
  unfold.setAttribute('aria-controls', panel.id);
  unfold.setAttribute('aria-expanded', 'false');
  unfold.innerHTML = CHEVRON;
  unfold.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    unfold.setAttribute('aria-expanded', String(!panel.hidden));
  });
  box.appendChild(unfold);
  panels[group] = panel;
}
for (const name of NAMES) strip(name, INSTRUMENTS[name].label, panels[INSTRUMENTS[name].group]);
{
  volumes.total = 100;
  const {box, fader} = channel('total', 'Total');
  const input = document.createElement('input');
  input.type = 'range';
  input.min = 0;
  input.max = 100;
  input.step = 1;
  input.dataset.track = 'total';
  input.setAttribute('aria-label', 'Volume général');
  input.addEventListener('input', () => {
    setVolume('total', Number(input.value));
    resetPeaks();
    saveMix();
  });
  fader.appendChild(input);
  const output = document.createElement('output');
  box.appendChild(output);
  sliders.total = input;
  outputs.total = output;
  setVolume('total', volumes.total);
}

const panLabel = value => value ? (value < 0 ? 'Gauche ' : 'Droite ') + Math.abs(value) + ' %' : 'Centre';
let edited = null;

function setEffect(name, param, value) {
  const [low, high] = FX[param];
  fxOf(name)[param] = Number.isFinite(value) ? Math.min(high, Math.max(low, Math.round(value))) : 0;
  if (param === 'pan') applyPan(name);
  else applySends(name);
  volumes.fx = effects;
  const button = document.querySelector('.fx[data-track=' + name + ']');
  button.classList.toggle('on', Object.values(fxOf(name)).some(Boolean));
}

function showEffects() {
  for (const input of document.querySelectorAll('#fxDialog input')) {
    const param = input.dataset.fx;
    const value = fxOf(edited)[param];
    input.value = value;
    $(param + 'Value').textContent = param === 'pan' ? panLabel(value) : value + ' %';
  }
}

for (const name of NAMES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'fx';
  button.dataset.track = name;
  button.textContent = 'FX';
  button.title = 'Effets de la piste';
  button.setAttribute('aria-label', 'Effets de la piste : ' + INSTRUMENTS[name].label);
  button.addEventListener('click', () => {
    edited = name;
    $('fxTitle').textContent = INSTRUMENTS[name].label;
    showEffects();
    $('fxDialog').showModal();
  });
  sliders[name].closest('.channel').appendChild(button);
}
for (const input of document.querySelectorAll('#fxDialog input')) {
  input.addEventListener('input', () => {
    setEffect(edited, input.dataset.fx, Number(input.value));
    showEffects();
    saveMix();
  });
  input.addEventListener('change', () => preview(edited));
}
$('fxClose').addEventListener('click', () => $('fxDialog').close());
$('mixer').append(...Object.values(panels));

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
  if (open && metering === null) measure();
});

let wav = null;

function clearWav() {
  if (wav) URL.revokeObjectURL($('wavLink').href);
  wav = null;
  $('wavReady').hidden = true;
  $('wavMessage').textContent = '';
}

async function makeWav() {
  disarm();
  stop();
  clearWav();
  const written = Boolean(playlist && playlist.blocks.length);
  if (!written && !NAMES.some(name => tracks[name].some(Boolean))) {
    $('wavMessage').textContent = 'Rien à exporter : ouvrez un morceau ou remplissez la grille.';
    return;
  }
  const blocks = written ? playlist.blocks : [blockOf('Rythme', copy(tracks), STEPS)];
  $('wavBtn').disabled = true;
  $('wavMessage').textContent = 'Création du fichier…';
  const title = written ? playlist.title : 'Pattern';
  try {
    const buffer = await renderSong(blocks, written ? playlist.harmony : null, Number(slider.value), Number($('swing').value));
    const name = (title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Zik') + '.wav';
    wav = new File([wavOf(buffer)], name, {type: 'audio/wav'});
    $('wavLink').href = URL.createObjectURL(wav);
    $('wavLink').download = name;
    $('wavShare').hidden = !(navigator.canShare && navigator.canShare({files: [wav]}));
    $('wavReady').hidden = false;
    $('wavMessage').textContent = name + ', ' + (wav.size / 1048576).toFixed(1) + ' Mo';
  } catch (e) {
    $('wavMessage').textContent = 'Fichier audio impossible sur ce téléphone.';
  }
  $('wavBtn').disabled = false;
}

$('wavBtn').addEventListener('click', makeWav);
$('wavQuick').addEventListener('click', () => {
  if ($('wavBtn').disabled) return;
  $('filesBtn').click();
  document.querySelector('[data-folder=myFolder]').click();
  makeWav();
  $('wavMessage').scrollIntoView({block: 'nearest'});
});
$('wavShare').addEventListener('click', () => {
  navigator.share({files: [wav]}).catch(e => {
    if (e.name !== 'AbortError') $('wavMessage').textContent = 'Partage impossible : utilisez « Télécharger ».';
  });
});

$('filesBtn').addEventListener('click', () => {
  clearWav();
  if (song) stop();
  say('');
  renderPatterns();
  renderPlaylists();
  renderKits();
  $('filesDialog').showModal();
});
$('filesClose').addEventListener('click', () => $('filesDialog').close());
$('filesDialog').addEventListener('close', disarm);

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
    button.textContent = (i + 1) + '. ' + block.label + (block.repeat ? ' ×' + block.repeat : '');
    button.dataset.index = i;
    draggable(button, i);
    list.appendChild(button);
  });
  document.querySelector('.block-actions').hidden = Boolean(song) || selected < 0;
  $('blockAdd').disabled = Boolean(song);
  $('blockCopy').disabled = $('blockRemove').disabled = Boolean(song) || selected < 0;
  $('blockLeft').disabled = Boolean(song) || selected <= 0;
  $('blockRepeat').disabled = Boolean(song) || selected < 0;
  $('blockRepeat').querySelector('.ico').textContent = '×' + ((selected >= 0 && playlist.blocks[selected].repeat) || 1);
  $('blockRight').disabled = Boolean(song) || selected < 0 || selected >= playlist.blocks.length - 1;
  $('songMessage').textContent = !song && selected >= 0
    ? 'La grille modifie le bloc ' + (selected + 1) + '. Touchez-le à nouveau pour le quitter.'
    : (playlist.blocks.length ? '' : 'Préparez la grille puis « + Ajouter ».');
  renderChords();
}

function chordName(chord) {
  const name = NOTE_NAMES[chord.root] + (chord.third === 3 ? ' m' : '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function renderChords() {
  const harmony = playlist.harmony;
  $('chords').hidden = !harmony;
  $('chords').replaceChildren(...(harmony ? harmony.chords : []).map(([step], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = chordName(chordAt(harmony, step));
    button.setAttribute('aria-label', 'Accord ' + (i + 1) + ' : ' + button.textContent);
    button.addEventListener('click', () => pickChord(i));
    return button;
  }));
}

function pickChord(index) {
  disarm();
  const harmony = playlist.harmony;
  const step = harmony.chords[index][0];
  const shown = chordName(chordAt(harmony, step));
  $('chordTitle').textContent = 'Accord ' + (index + 1);
  $('chordList').replaceChildren(...CHORD_CHOICES[harmony.mode].map(numeral => {
    const chords = harmony.chords.map((chord, i) => i === index ? [step, numeral] : chord);
    const chord = chordAt({...harmony, chords}, step);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = chordName(chord);
    button.setAttribute('aria-pressed', String(button.textContent === shown));
    button.addEventListener('click', () => {
      playlist.harmony = {...harmony, chords};
      $('chordDialog').close();
      persist();
      renderPlaylist();
      if (!timer) {
        audio();
        VOICES.pad(ctx.currentTime, chord);
      }
    });
    return button;
  }));
  $('chordDialog').showModal();
}
$('chordClose').addEventListener('click', () => $('chordDialog').close());

$('blockRepeat').addEventListener('click', () => {
  stop();
  const block = playlist.blocks[selected];
  const next = REPEATS[(REPEATS.indexOf(block.repeat || 1) + 1) % REPEATS.length];
  if (next > 1) block.repeat = next;
  else delete block.repeat;
  persist();
  renderPlaylist();
});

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
  setSwing(0);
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

function openSong(entry) {
  const mix = readMixes()[entry.title] || aiMix(entry);
  openPlaylist(aiPlaylist(entry), entry.bpm);
  setSwing(entry.swing);
  applySounds(aiSounds(entry), mix);
  showSettings();
  persist();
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
  playlist.blocks.splice(selected + 1, 0, blockOf(block.label, copy(block.grid), block.length, block.repeat));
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

for (const entry of AI_SONGS) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = entry.title;
  button.addEventListener('click', () => openSong(entry));
  item.appendChild(button);
  $('aiSongs').appendChild(item);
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

for (const folder of document.querySelectorAll('[data-folder]')) {
  folder.addEventListener('click', () => {
    disarm();
    for (const other of document.querySelectorAll('[data-folder]')) {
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
    const stored = sounds && sounds[name];
    if (stored) {
      Object.assign(settings[name], cleanSettings(name, stored));
      loadSound(name);
    }
    applyChain(name);
  }
  for (const name of [...CHANNELS, 'total']) {
    const volume = levels && levels[name];
    setVolume(name, Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) : 100);
  }
  for (const name of NAMES) {
    const stored = levels && levels.fx && levels.fx[name];
    for (const param of Object.keys(FX)) setEffect(name, param, stored ? stored[param] : 0);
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
  setSwing(pattern.swing || 0);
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
      setSwing(entry.swing || 0);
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

function renderKits() {
  const list = $('kits');
  list.textContent = '';
  let kits = [];
  try {
    kits = readKits();
  } catch (e) {
    say('Kits illisibles sur ce téléphone.');
  }
  for (const kit of kits) {
    const item = document.createElement('li');
    const load = document.createElement('button');
    load.type = 'button';
    load.className = 'load';
    load.textContent = 'Kit : ' + kit.name;
    load.addEventListener('click', () => {
      disarm();
      for (const name of Object.keys(kit.settings)) {
        Object.assign(settings[name], kit.settings[name]);
        applyChain(name);
        loadSound(name);
      }
      showSettings();
      persist();
      say('Kit « ' + kit.name + ' » chargé.');
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove';
    remove.textContent = 'Supprimer';
    remove.addEventListener('click', () => {
      if (!confirmTwice(remove, 'Confirmer')) return;
      try {
        writeKits(readKits().filter(k => k.name !== kit.name));
        say('Kit « ' + kit.name + ' » supprimé.');
      } catch (e) {
        say('Suppression impossible sur ce téléphone.');
      }
      renderKits();
    });
    item.append(load, remove);
    list.appendChild(item);
  }
}

$('kitForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('kitName').value.trim();
  if (!name) return say('Donnez un nom au kit.');
  try {
    const kits = readKits();
    const index = kits.findIndex(k => k.name === name);
    if (index >= 0 && !confirmTwice($('kitSave'), 'Remplacer ?')) return;
    disarm();
    const kit = {name, settings};
    if (index >= 0) kits[index] = kit;
    else kits.push(kit);
    writeKits(kits);
    $('kitName').value = '';
    $('kitName').blur();
    renderKits();
    say('Kit « ' + name + ' » enregistré.');
  } catch (err) {
    say('Enregistrement impossible sur ce téléphone.');
  }
});
$('kitName').addEventListener('input', disarm);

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
    const pattern = {name, tracks, bpm: Number(slider.value), swing: Number(swingSlider.value), settings, volumes};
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

const extras = (sounds, kits) => (sounds ? ', ' + sounds + ' son(s)' : '') + (kits ? ', ' + kits + ' kit(s)' : '');

$('exportBtn').addEventListener('click', () => {
  disarm();
  let data = null;
  try {
    data = exportData();
  } catch (e) {
    return say('Export impossible sur ce téléphone.');
  }
  if (![data.playlists, data.patterns, data.sounds, data.kits].some(list => list.length)) return say('Rien à exporter : enregistrez d’abord un morceau ou un pattern.');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], {type: 'application/json'}));
  link.download = 'zik-' + new Date().toISOString().slice(0, 10) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  say(data.playlists.length + ' morceau(x) et ' + data.patterns.length + ' pattern(s)' + extras(data.sounds.length, data.kits.length) + ' exportés.');
});

$('importBtn').addEventListener('click', () => {
  disarm();
  $('importFile').click();
});

$('importFile').addEventListener('change', async () => {
  const file = $('importFile').files[0];
  $('importFile').value = '';
  if (!file) return;
  if (file.size > 2000000) return say('Fichier trop gros.');
  try {
    const added = importData(await file.text());
    if (!added) return say('Ce fichier n’est pas un export Zik.');
    renderPlaylists();
    renderPatterns();
    renderKits();
    say(added.playlists + ' morceau(x) et ' + added.patterns + ' pattern(s)' + extras(added.sounds, added.kits) + ' importés.');
  } catch (e) {
    say('Import impossible sur ce téléphone.');
  }
});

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
$('playBtn').addEventListener('click', resetPeaks);
slider.addEventListener('input', () => setBpm(slider.value));
swingSlider.addEventListener('input', () => setSwing(swingSlider.value));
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
      groups: Object.keys(GROUPS).filter(group => !$('members-' + group).hidden),
      tempo: !$('tempo').hidden,
      patternName: $('patternName').value,
      bpm: Number(slider.value),
      swing: Number(swingSlider.value),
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
  setSwing(session.swing || 0);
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
  for (const group of Array.isArray(session.groups) ? session.groups : []) {
    if (GROUPS[group]) document.querySelector('.unfold[data-group="' + group + '"]').click();
  }
  if (session.tempo) $('bpmBtn').click();
  $('patternName').value = session.patternName || '';
  select(INSTRUMENTS[session.current] ? session.current : current);
  renderPlaylist();
  window.scrollTo(0, session.scroll || 0);
}

history.scrollRestoration = 'manual';
setBpm(slider.value);
setSwing(swingSlider.value);
restoreSession();
for (const type of ['click', 'input', 'change', 'pointerup']) document.addEventListener(type, () => setTimeout(saveSession));
window.addEventListener('scroll', saveSession, {passive: true});
window.addEventListener('pagehide', saveSession);
document.addEventListener('visibilitychange', saveSession);
