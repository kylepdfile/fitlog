// Rest timer (between sets) and interval timer (work / rest rounds).
// Times are based on the clock, not on counting ticks, so they stay correct if the phone slows the page down.

let audio;
export function unlockAudio() {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* no sound available */ }
}
export function beep(freq = 880, ms = 160, times = 1) {
  if (!audio) return;
  for (let i = 0; i < times; i++) {
    const t = audio.currentTime + i * (ms / 1000 + 0.08);
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + ms / 1000 + 0.02);
  }
}
const buzz = pattern => { try { navigator.vibrate?.(pattern); } catch { /* ignore */ } };

export const fmtClock = sec => {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

// Keep the screen awake while a timer runs (where the browser allows it).
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* not allowed, fine */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (rest.endAt || interval.running)) keepAwake(true);
});

// ---------------- Rest timer ----------------
export const rest = { endAt: 0, total: 0, finishedAt: 0 };
let restTick = null;

export function startRest(seconds) {
  unlockAudio();
  rest.total = seconds; rest.endAt = Date.now() + seconds * 1000; rest.finishedAt = 0;
  keepAwake(true);
  runRest();
}
export function addRest(seconds) {
  if (!rest.endAt) return;
  rest.endAt += seconds * 1000; rest.total = Math.max(1, rest.total + seconds);
  if (rest.endAt <= Date.now()) stopRest(); else drawRest();
}
export function stopRest() {
  rest.endAt = 0; rest.finishedAt = 0;
  clearInterval(restTick); restTick = null;
  if (!interval.running) keepAwake(false);
  drawRest();
}
function runRest() {
  clearInterval(restTick);
  drawRest();
  restTick = setInterval(() => {
    const left = (rest.endAt - Date.now()) / 1000;
    if (left <= 0 && !rest.finishedAt) {
      rest.finishedAt = Date.now();
      beep(988, 220, 3); buzz([300, 120, 300]);
    }
    // Hide the bar a few seconds after rest is over.
    if (rest.finishedAt && Date.now() - rest.finishedAt > 6000) { stopRest(); return; }
    drawRest();
  }, 250);
}
function drawRest() {
  const bar = document.getElementById('restbar');
  if (!bar) return;
  document.body.classList.toggle('resting', !!rest.endAt);
  if (!rest.endAt) { bar.hidden = true; return; }
  bar.hidden = false;
  const left = (rest.endAt - Date.now()) / 1000;
  const done = left <= 0;
  bar.classList.toggle('finished', done);
  document.getElementById('restbar-time').textContent = done ? 'Go! Next set' : fmtClock(left);
  document.getElementById('restbar-fill').style.width = (done ? 100 : (1 - left / rest.total) * 100) + '%';
}

// ---------------- Interval timer ----------------
export const interval = {
  running: false, paused: false, phases: [], index: 0, phaseEnd: 0, pausedLeft: 0, onTick: null,
};
let intTick = null;

export function startInterval({ work, rest: restSec, rounds, prep = 5 }) {
  unlockAudio();
  const phases = [];
  if (prep > 0) phases.push({ kind: 'prep', label: 'Get ready', sec: prep });
  for (let r = 1; r <= rounds; r++) {
    phases.push({ kind: 'work', label: 'Work', sec: work, round: r });
    if (restSec > 0 && r < rounds) phases.push({ kind: 'rest', label: 'Rest', sec: restSec, round: r });
  }
  Object.assign(interval, { running: true, paused: false, phases, index: 0, rounds, phaseEnd: Date.now() + phases[0].sec * 1000 });
  keepAwake(true);
  beep(660, 120);
  clearInterval(intTick);
  let lastWhole = null;
  intTick = setInterval(() => {
    if (interval.paused) return;
    const left = (interval.phaseEnd - Date.now()) / 1000;
    const whole = Math.ceil(left);
    if (whole !== lastWhole && whole <= 3 && whole >= 1) beep(660, 90);
    lastWhole = whole;
    if (left <= 0) {
      interval.index++;
      if (interval.index >= interval.phases.length) { finishInterval(); return; }
      const p = interval.phases[interval.index];
      interval.phaseEnd = Date.now() + p.sec * 1000;
      if (p.kind === 'work') { beep(1046, 260); buzz(250); } else { beep(523, 260); buzz([120, 80, 120]); }
    }
    interval.onTick?.();
  }, 100);
  interval.onTick?.();
}
export function pauseInterval() {
  if (!interval.running) return;
  if (interval.paused) { interval.phaseEnd = Date.now() + interval.pausedLeft; interval.paused = false; }
  else { interval.pausedLeft = interval.phaseEnd - Date.now(); interval.paused = true; }
  interval.onTick?.();
}
export function stopInterval() {
  clearInterval(intTick); intTick = null;
  interval.running = false; interval.paused = false;
  if (!rest.endAt) keepAwake(false);
  interval.onTick?.();
}
function finishInterval() {
  beep(1046, 200, 3); buzz([400, 150, 400]);
  stopInterval();
  interval.justFinished = true;
  interval.onTick?.();
}
export function intervalLeft() {
  if (!interval.running) return 0;
  return interval.paused ? interval.pausedLeft / 1000 : (interval.phaseEnd - Date.now()) / 1000;
}
