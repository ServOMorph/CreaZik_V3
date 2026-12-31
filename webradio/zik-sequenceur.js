'use strict';

function hit(step = 0, note) {
  audio();
  const harmony = (song || selected >= 0) && playlist && playlist.harmony;
  voice(current, ctx.currentTime, harmony ? chordAt(harmony, step) : null, note);
}

const slider = $('bpm');
let timer = null, nextTime = 0, position = 0, bars = 0, pass = 0, pending = [], song = null, free = null;
let playlist = null, selected = -1, playing = -1;

function setBpm(value) {
  slider.value = value;
  tuneEcho();
  $('bpmValue').textContent = slider.value + ' BPM';
  $('bpmBtn').querySelector('small').textContent = slider.value;
  if (playlist) persist();
}

const swingSlider = $('swing');
function setSwing(value) {
  swingSlider.value = value;
  $('swingValue').textContent = 'Swing ' + swingSlider.value + ' %';
  if (playlist) persist();
}

const tracks = Object.fromEntries(NAMES.map(name => [name, new Array(STEPS).fill(false)]));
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
    const late = step % 2 ? 15 / Number(slider.value) * Number(swingSlider.value) / 200 : 0;
    for (const name of played) voice(name, nextTime + late, chord, grid[name][step]);
    pending.push(setTimeout(() => {
      if (bar && step === 0) {
        playing = index;
        fill(bar.grid);
        renderPlaylist();
      }
      playhead(step);
      played.filter(audible).forEach(flash);
    }, delay + late * 1000));
    if (pending.length > 8) pending.shift();
    nextTime += 15 / Number(slider.value);
    position = step + 1;
    if (position >= length) {
      position = 0;
      if (!bar || ++pass >= (bar.repeat || 1)) {
        pass = 0;
        bars++;
      }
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
  pass = 0;
  nextTime = ctx.currentTime + 0.05;
  timer = setInterval(schedule, 25);
  schedule();
  showButton(true);
}
