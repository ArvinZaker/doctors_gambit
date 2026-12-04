'use strict';

const $ = (id) => document.getElementById(id);
const setup = $('setup');
const clock = $('clock');
const sides = [...clock.querySelectorAll('.side')];
const pauseButton = $('pause');
const restartButton = $('restart');
const outsideClock = document.querySelectorAll('.skip, .site-nav, main, footer');

const LIMITS = {min: [1, 180], inc: [0, 60]};
const settings = {min: 5, inc: 0};
try { Object.assign(settings, JSON.parse(localStorage.getItem('dg-clock'))); } catch {}

let game;          // current game state
let frame = 0;     // animation frame id
let wakeLock = null;
let confirmTimer = 0;
let audio = null;  // Web Audio context, created by a tap so phones allow sound
let alarm = null;  // output node of the alarm while it is scheduled

function showSettings() {
  $('min-value').textContent = settings.min;
  $('inc-value').textContent = settings.inc;
  $('egg').textContent = TINY[settings.min] || '';
  setup.querySelectorAll('.presets button').forEach((button) => {
    const on = Number(button.dataset.min) === settings.min && Number(button.dataset.inc) === settings.inc;
    button.setAttribute('aria-pressed', on);
  });
}

// Easter egg: below one minute the minus button keeps halving.
const TINY = {
  0.5: 'Hyper bullet. Are we sure about this?',
  0.25: 'Supersonic chess. Premove everything.',
  0.125: 'Ludicrous speed. Your hand is now a blur.',
  0.0625: 'Quantum chess. You have both won and lost.',
  0.03125: 'Light speed. The pieces have filed a complaint.',
};

function step(name, direction) {
  const value = settings[name];
  if (name === 'min' && (value < 1 || (value === 1 && direction < 0))) {
    settings.min = Math.max(0.03125, direction < 0 ? value / 2 : value * 2);
    showSettings();
    return;
  }
  const edge = direction > 0 ? value : value - 1;
  const size = edge >= 30 ? 5 : 1;
  const [low, high] = LIMITS[name];
  settings[name] = Math.min(high, Math.max(low, value + direction * size));
  showSettings();
}

// An icon button keeps its name in aria-label and title.
function face(button, icon, name) {
  const use = button.querySelector('use');
  if (use.getAttribute('href') !== `#icon-${icon}`) use.setAttribute('href', `#icon-${icon}`);
  button.setAttribute('aria-label', name);
  button.title = name;
}

function unlockAudio() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  audio ||= new Context();
  if (audio.state !== 'running') audio.resume().catch(() => {});
}

function stopAlarm() {
  alarm?.disconnect();
  alarm = null;
}

// Four bursts of four beeps, about five seconds.
function playAlarm() {
  if (!audio) return;
  stopAlarm();
  alarm = audio.createGain();
  alarm.connect(audio.destination);
  for (let burst = 0; burst < 4; burst++) {
    for (let beep = 0; beep < 4; beep++) {
      const at = audio.currentTime + burst * 1.3 + beep * 0.22;
      const tone = audio.createOscillator();
      const level = audio.createGain();
      tone.type = 'square';
      tone.frequency.value = beep % 2 ? 880 : 1175;
      level.gain.setValueAtTime(0.5, at);
      level.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
      tone.connect(level).connect(alarm);
      tone.start(at);
      tone.stop(at + 0.19);
    }
  }
}

function newGame() {
  stopAlarm();
  const ms = settings.min * 60000;
  // active: index of the running side. white: set by the first tap.
  game = {left: [ms, ms], moves: [0, 0], active: null, white: null, paused: false, flagged: null, since: 0};
}

function remaining(side) {
  const running = game.active === side && !game.paused && game.flagged === null;
  return Math.max(0, game.left[side] - (running ? performance.now() - game.since : 0));
}

function format(ms) {
  if (ms < 20000) {
    const tenths = Math.ceil(ms / 100);
    return `0:${String(Math.floor(tenths / 10)).padStart(2, '0')}.${tenths % 10}`;
  }
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

function put(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function render() {
  sides.forEach((button, i) => {
    const started = game.active !== null;
    const ms = remaining(i);
    const colour = !started ? '' : game.white === i ? 'White' : 'Black';
    let state = 'waiting';
    let turn = "Opponent's turn";
    if (game.flagged !== null) {
      state = game.flagged === i ? 'flagged' : 'won';
      turn = game.flagged === i ? 'Time is up' : 'You win on time';
    } else if (!started) {
      state = 'ready';
      turn = 'Black taps here to start';
    } else if (game.paused) {
      state = 'paused';
      turn = game.active === i ? 'Paused, your turn' : "Paused, opponent's turn";
    } else if (game.active === i) {
      state = 'active';
      turn = 'Your turn. Tap after your move';
    }
    button.dataset.state = state;
    button.classList.toggle('low', ms < 20000);
    button.classList.toggle('long', ms >= 3600000);
    put(button.querySelector('.side-name'), colour);
    put(button.querySelector('.side-time'), format(ms));
    put(button.querySelector('.side-turn'), turn);
    put(button.querySelector('.side-moves'), started ? `Moves: ${game.moves[i]}` : '');
  });
  if (game.paused) face(pauseButton, 'play', 'Resume'); else face(pauseButton, 'pause', 'Pause');
  pauseButton.disabled = game.active === null || game.flagged !== null;
}

function checkFlag() {
  if (game.active === null || game.paused || game.flagged !== null) return false;
  if (remaining(game.active) > 0) return false;
  game.left[game.active] = 0;
  game.flagged = game.active;
  put($('clock-status'), `Time is up. ${game.white === game.active ? 'White' : 'Black'} is out of time.`);
  buzz([200, 100, 200]);
  playAlarm();
  return true;
}

function tick() {
  checkFlag();
  render();
  frame = game.active !== null && !game.paused && game.flagged === null ? requestAnimationFrame(tick) : 0;
}

function refresh() {
  cancelAnimationFrame(frame);
  tick();
}

function buzz(pattern) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

function tap(side) {
  unlockAudio();
  if (game.paused || game.flagged !== null) return;
  if (game.active === null) {
    // The first tap comes from Black and starts White's clock.
    game.white = 1 - side;
    game.active = 1 - side;
  } else {
    if (side !== game.active || checkFlag()) { refresh(); return; }
    game.left[side] = remaining(side) + settings.inc * 1000;
    game.moves[side] += 1;
    game.active = 1 - side;
  }
  game.since = performance.now();
  put($('clock-status'), `${game.white === game.active ? 'White' : 'Black'} to move.`);
  buzz(30);
  refresh();
}

function pause() {
  if (game.active === null || game.paused || game.flagged !== null) return;
  if (!checkFlag()) {
    game.left[game.active] = remaining(game.active);
    game.paused = true;
  }
  refresh();
}

function resume() {
  game.paused = false;
  game.since = performance.now();
  refresh();
}

const changeButton = $('change');

function clearConfirm() {
  clearTimeout(confirmTimer);
  face(restartButton, 'restart', 'Restart');
  face(changeButton, 'change', 'Change time');
  restartButton.classList.remove('confirm');
  changeButton.classList.remove('confirm');
}

// During a game the first tap pauses and asks; the second tap does it.
function confirmThen(button, action) {
  const inGame = game.active !== null && game.flagged === null;
  if (inGame && !button.classList.contains('confirm')) {
    clearConfirm();
    pause();
    face(button, 'check', `Tap again to confirm: ${button.title}`);
    button.classList.add('confirm');
    confirmTimer = setTimeout(clearConfirm, 3000);
    return;
  }
  clearConfirm();
  action();
}

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch {}
}

function openClock() {
  unlockAudio();
  try { localStorage.setItem('dg-clock', JSON.stringify(settings)); } catch {}
  newGame();
  clearConfirm();
  clock.hidden = false;
  document.body.classList.add('clock-on');
  outsideClock.forEach((element) => { element.inert = true; });
  document.documentElement.requestFullscreen?.().catch(() => {});
  keepAwake();
  refresh();
  sides[1].focus({preventScroll: true});
}

function closeClock() {
  stopAlarm();
  cancelAnimationFrame(frame);
  clearConfirm();
  clock.hidden = true;
  document.body.classList.remove('clock-on');
  outsideClock.forEach((element) => { element.inert = false; });
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  wakeLock?.release().catch(() => {});
  wakeLock = null;
  $('open-clock').focus();
}

setup.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.step) step(button.dataset.step, Number(button.dataset.dir));
  else if (button.dataset.min) {
    settings.min = Number(button.dataset.min);
    settings.inc = Number(button.dataset.inc);
    showSettings();
  } else if (button.id === 'open-clock') openClock();
});

sides.forEach((button, i) => {
  // React when the finger lands, not when it lifts.
  button.addEventListener('pointerdown', (event) => { if (event.button === 0) tap(i); });
  // Keyboard presses arrive as clicks with no pointer.
  button.addEventListener('click', (event) => { if (event.detail === 0) tap(i); });
  button.addEventListener('contextmenu', (event) => event.preventDefault());
});

pauseButton.addEventListener('click', () => {
  clearConfirm();
  if (game.paused) resume(); else pause();
});

restartButton.addEventListener('click', () => confirmThen(restartButton, () => {
  newGame();
  refresh();
}));

changeButton.addEventListener('click', () => confirmThen(changeButton, closeClock));

document.addEventListener('visibilitychange', () => {
  if (clock.hidden) return;
  if (document.hidden) pause(); else keepAwake();
});

showSettings();
setup.hidden = false;
