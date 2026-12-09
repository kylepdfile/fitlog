// FitLog: the screens and what the buttons do.
import {
  state, save, uid, todayKey, day, exercise, toUnit, fromUnit, unit, workoutVolume,
  lastSetsFor, personalBests, replaceAll, resetAll,
} from './store.js';
import { lineChart, barChart, compact } from './charts.js';
import {
  rest, startRest, addRest, stopRest, interval, startInterval, pauseInterval, stopInterval,
  intervalLeft, fmtClock, unlockAudio,
} from './timer.js';

// ---------------- Small helpers ----------------
const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (v === '' || v == null || isNaN(Number(v)) ? '' : Number(v));
const fmtNum = n => Math.round(n).toLocaleString();
const shortDate = ms => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const longDate = ms => new Date(ms).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const keyToMs = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const mins = ms => Math.max(1, Math.round(ms / 60000));
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const weightText = kg => (kg ? `${toUnit(kg)} ${unit()}` : 'bodyweight');

function weekStart(ms) {
  const d = new Date(ms); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d.getTime();
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------------- Router ----------------
const TITLES = { today: 'Today', workout: 'Workout', plans: 'Plans', plan: 'Edit plan', progress: 'Progress', timer: 'Timer', settings: 'Settings' };
let cleanup = null; // stops per-screen clocks when leaving a screen

function route() {
  const [name = 'today', arg] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: TITLES[name] ? name : 'today', arg };
}

function render() {
  const { name, arg } = route();
  if (cleanup) { cleanup(); cleanup = null; }
  $('#title').textContent = TITLES[name];
  document.title = `${TITLES[name]} · FitLog`;
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === (name === 'plan' ? 'plans' : name)));
  const view = $('#view');
  const y = window.scrollY;
  view.innerHTML = VIEWS[name](arg);
  AFTER[name]?.(arg);
  return y;
}
// Re-render the same screen without jumping to the top.
function refresh() { const y = render(); window.scrollTo(0, y); }

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
let resizeT;
window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (['progress'].includes(route().name)) refresh(); }, 200); });

// ---------------- TODAY ----------------
function meter(value, goal) {
  const pct = goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  return `<div class="meter ${value >= goal && goal > 0 ? 'done' : ''}" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><div style="width:${pct}%"></div></div>`;
}

function nextPlanDay() {
  const n = state.nextPlanDay;
  const plan = n && state.plans.find(p => p.id === n.planId);
  if (!plan || !plan.days.length) return null;
  const dayIndex = Math.min(n.dayIndex, plan.days.length - 1);
  return { plan, day: plan.days[dayIndex], dayIndex };
}

function workoutCard() {
  if (state.active) {
    return `<div class="card"><h2>🏋️ Workout in progress</h2>
      <p class="muted">${esc(state.active.name)} · <span class="clock" data-since="${state.active.start}"></span></p>
      <a class="btn block" href="#/workout">Continue workout</a></div>`;
  }
  const t = todayKey();
  const doneToday = state.workouts.filter(w => todayKey(new Date(w.end)) === t);
  const next = nextPlanDay();
  let html = '<div class="card"><h2>🏋️ Workout</h2>';
  if (doneToday.length) html += `<p>✅ Done today: <strong>${doneToday.map(w => esc(w.name)).join(', ')}</strong></p>`;
  if (next) {
    html += `<p class="muted small-text">Next in your plan</p>
      <p><strong>${esc(next.day.name)}</strong> <span class="muted">· ${next.day.items.length} exercises</span></p>
      <button class="btn block" data-action="start-plan-day" data-plan="${next.plan.id}" data-day="${next.day.id}">Start ${esc(next.day.name)}</button>`;
  } else {
    html += `<button class="btn block" data-action="start-empty">Start a workout</button>`;
  }
  return html + '</div>';
}

function viewToday() {
  const s = state.settings;
  const d = day();
  const kcal = d.food.reduce((a, f) => a + (f.kcal || 0), 0);
  const lastW = state.bodyWeight[state.bodyWeight.length - 1];
  return `
    <p class="muted" style="margin:0 4px 12px">${esc(longDate(Date.now()))}</p>
    ${workoutCard()}
    <div class="grid2">
      <div class="card meter-card">
        <h2>💧 Water</h2>
        <div><span class="big">${d.water}</span> <span class="of">/ ${s.waterGoal} glasses</span></div>
        ${meter(d.water, s.waterGoal)}
        <p class="muted small-text" style="margin:0 0 10px">${fmtNum(d.water * s.glassMl)} ml of ${fmtNum(s.waterGoal * s.glassMl)} ml</p>
        <div class="stepper">
          <button class="btn ghost" data-action="water" data-n="-1" aria-label="Remove a glass">−</button>
          <button class="btn" data-action="water" data-n="1" aria-label="Add a glass">+ 1</button>
        </div>
      </div>
      <div class="card meter-card">
        <h2>👟 Steps</h2>
        <div><span class="big">${fmtNum(d.steps)}</span> <span class="of">/ ${fmtNum(s.stepGoal)}</span></div>
        ${meter(d.steps, s.stepGoal)}
        <form class="row" data-form="steps">
          <input type="number" name="steps" inputmode="numeric" min="0" placeholder="Steps today" aria-label="Steps today">
          <button class="btn small" type="submit">Save</button>
        </form>
      </div>
    </div>
    <div class="card meter-card">
      <h2>🍽️ Calories eaten</h2>
      <div><span class="big">${fmtNum(kcal)}</span> <span class="of">/ ${fmtNum(s.calorieGoal)} kcal</span></div>
      ${meter(kcal, s.calorieGoal)}
      <p class="muted small-text" style="margin:0 0 6px">${kcal <= s.calorieGoal ? `${fmtNum(s.calorieGoal - kcal)} kcal left` : `${fmtNum(kcal - s.calorieGoal)} kcal over your goal`}</p>
      ${d.food.length ? `<ul class="list food-list">${d.food.map(f => `
        <li><span class="grow">${esc(f.name)}</span><span class="muted">${fmtNum(f.kcal)} kcal</span>
        <button class="icon-btn" data-action="food-del" data-id="${f.id}" aria-label="Remove ${esc(f.name)}">✕</button></li>`).join('')}</ul>` : ''}
      <form class="row" data-form="food" style="margin-top:8px">
        <input type="text" name="name" placeholder="Food, e.g. Chicken wrap" aria-label="Food name" class="grow">
        <input type="number" name="kcal" inputmode="numeric" min="0" placeholder="kcal" aria-label="Calories" style="width:90px">
        <button class="btn small" type="submit">Add</button>
      </form>
    </div>
    <div class="card">
      <h2>⚖️ Body weight</h2>
      <p class="muted small-text" style="margin:0 0 8px">${lastW ? `Last: ${toUnit(lastW.kg)} ${unit()} on ${shortDate(keyToMs(lastW.date))}` : 'Weigh in to track your progress.'}</p>
      <form class="row" data-form="weight">
        <input type="number" name="w" step="0.1" min="0" inputmode="decimal" placeholder="Weight in ${unit()}" aria-label="Body weight in ${unit()}">
        <button class="btn small" type="submit">Save</button>
      </form>
    </div>`;
}

// ---------------- WORKOUT ----------------
function newEntry(exerciseId, sets = 3, reps = '') {
  const prev = lastSetsFor(exerciseId);
  const list = [];
  for (let i = 0; i < sets; i++) {
    const p = prev[i] || prev[prev.length - 1];
    list.push({ weight: p ? p.weight : '', reps: reps || (p ? p.reps : ''), done: false });
  }
  return { id: uid(), exerciseId, sets: list };
}

function startWorkout(name, entries, planId = null, dayId = null) {
  if (state.active) { location.hash = '#/workout'; toast('Finish or cancel your current workout first'); return; }
  unlockAudio();
  state.active = { id: uid(), name, start: Date.now(), planId, dayId, entries };
  save();
  if (location.hash === '#/workout') refresh(); else location.hash = '#/workout';
}

function setsTable(en, ei) {
  const prev = lastSetsFor(en.exerciseId);
  return `<table class="sets"><thead><tr><th>Set</th><th>Last time</th><th>${unit()}</th><th>Reps</th><th><span class="sr">Done</span></th></tr></thead><tbody>
    ${en.sets.map((s, si) => `<tr class="${s.done ? 'done' : ''}">
      <td>${si + 1}</td>
      <td class="prev">${prev[si] ? `${prev[si].weight ? toUnit(prev[si].weight) : 'BW'} × ${prev[si].reps}` : '–'}</td>
      <td><input type="number" inputmode="decimal" step="0.5" min="0" value="${s.weight === '' ? '' : toUnit(s.weight)}" placeholder="0"
        data-set="${ei}.${si}" data-field="weight" aria-label="Set ${si + 1} weight"></td>
      <td><input type="number" inputmode="numeric" min="0" value="${esc(s.reps)}" placeholder="0"
        data-set="${ei}.${si}" data-field="reps" aria-label="Set ${si + 1} reps"></td>
      <td><button class="check ${s.done ? 'on' : ''}" data-action="set-done" data-set="${ei}.${si}" aria-pressed="${s.done}" aria-label="Set ${si + 1} done">✓</button></td>
    </tr>`).join('')}</tbody></table>`;
}

function viewActiveWorkout() {
  const a = state.active;
  const done = a.entries.reduce((n, en) => n + en.sets.filter(s => s.done).length, 0);
  return `
    <div class="workout-head">
      <input type="text" value="${esc(a.name)}" data-field="workout-name" aria-label="Workout name" class="grow">
      <span class="clock" data-since="${a.start}"></span>
    </div>
    ${a.entries.length ? '' : '<div class="card empty">No exercises yet. Add your first one below.</div>'}
    ${a.entries.map((en, ei) => `
      <div class="card ex-card">
        <h2>${esc(exercise(en.exerciseId).name)}<span class="spacer"></span>
          <button class="icon-btn" data-action="ex-remove" data-i="${ei}" aria-label="Remove exercise">🗑️</button></h2>
        ${setsTable(en, ei)}
        <div class="row" style="margin-top:8px">
          <button class="btn small ghost" data-action="set-add" data-i="${ei}">+ Add set</button>
          ${en.sets.length > 1 ? `<button class="btn small ghost" data-action="set-remove" data-i="${ei}">− Remove set</button>` : ''}
        </div>
      </div>`).join('')}
    <button class="btn ghost block" data-action="ex-add" style="margin-bottom:14px">+ Add exercise</button>
    <button class="btn block" data-action="finish" style="margin-bottom:10px">Finish workout (${plural(done, 'set')} done)</button>
    <button class="btn danger block" data-action="cancel-workout">Cancel workout</button>`;
}

function workoutSummary(w) {
  const sets = w.entries.reduce((n, en) => n + en.sets.filter(s => s.done).length, 0);
  return `${shortDate(w.end)} · ${mins(w.end - w.start)} min · ${plural(sets, 'set')} · ${compact(toUnit(workoutVolume(w)))} ${unit()} lifted`;
}

function viewWorkout() {
  if (state.active) return viewActiveWorkout();
  const next = nextPlanDay();
  const history = state.workouts.slice().reverse();
  return `
    <div class="card">
      <h2>Start a workout</h2>
      ${next ? `<button class="btn block" style="margin-bottom:10px" data-action="start-plan-day" data-plan="${next.plan.id}" data-day="${next.day.id}">Next in plan: ${esc(next.day.name)}</button>` : ''}
      <div class="grid2">
        <button class="btn ghost" data-action="pick-plan-day">Choose plan day</button>
        <button class="btn ghost" data-action="start-empty">Empty workout</button>
      </div>
    </div>
    <h3 class="section-title">History</h3>
    ${history.length ? history.map(w => `
      <details class="card">
        <summary style="cursor:pointer"><strong>${esc(w.name)}</strong><div class="muted small-text">${workoutSummary(w)}</div></summary>
        <ul class="list" style="margin-top:10px">${w.entries.filter(en => en.sets.some(s => s.done)).map(en => `
          <li><strong>${esc(exercise(en.exerciseId).name)}</strong>
            <div class="muted small-text">${en.sets.filter(s => s.done).map(s => `${s.weight ? toUnit(s.weight) + ' ' + unit() : 'BW'} × ${s.reps}`).join(' · ')}</div></li>`).join('')}
        </ul>
        <button class="btn small danger" data-action="workout-del" data-id="${w.id}">Delete this workout</button>
      </details>`).join('') : '<div class="card empty">No workouts yet. Your finished workouts will show up here.</div>'}`;
}

// ---------------- PLANS ----------------
function viewPlans() {
  const cur = state.nextPlanDay?.planId;
  return `
    <p class="muted" style="margin:0 4px 12px">A plan is your weekly routine. Workouts started from a plan are filled in for you, and the app remembers which day is next.</p>
    ${state.plans.map(p => `
      <div class="card">
        <h2>${esc(p.name)}<span class="spacer"></span>${p.id === cur ? '<span class="tag">Current plan</span>' : ''}</h2>
        <ul class="list">${p.days.map((d, i) => `
          <li class="row"><div class="grow"><strong>${esc(d.name)}</strong>
            <div class="muted small-text">${d.items.map(it => esc(exercise(it.exerciseId).name)).join(', ') || 'No exercises yet'}</div></div>
            ${p.id === cur && state.nextPlanDay.dayIndex === i ? '<span class="tag">Next</span>' : ''}
            <button class="btn small" data-action="start-plan-day" data-plan="${p.id}" data-day="${d.id}" ${d.items.length ? '' : 'disabled'}>Start</button></li>`).join('')}
        </ul>
        <div class="row wrap" style="margin-top:10px">
          <a class="btn small ghost" href="#/plan/${p.id}">Edit</a>
          ${p.id !== cur ? `<button class="btn small ghost" data-action="plan-current" data-plan="${p.id}">Make current</button>` : ''}
        </div>
      </div>`).join('')}
    <button class="btn block" data-action="plan-new">+ New plan</button>`;
}

function viewPlan(id) {
  const p = state.plans.find(x => x.id === id);
  if (!p) return '<div class="card empty">This plan was deleted. <a href="#/plans">Back to plans</a></div>';
  return `
    <a href="#/plans" class="btn small ghost" style="margin-bottom:12px">← All plans</a>
    <div class="card"><label class="field"><span>Plan name</span>
      <input type="text" value="${esc(p.name)}" data-plan-field="name" data-plan="${p.id}"></label></div>
    ${p.days.map((d, di) => `
      <div class="card">
        <div class="row" style="margin-bottom:10px">
          <input type="text" class="grow" value="${esc(d.name)}" data-plan-field="day-name" data-plan="${p.id}" data-day="${di}" aria-label="Day name">
          <button class="icon-btn" data-action="day-del" data-plan="${p.id}" data-day="${di}" aria-label="Delete day">🗑️</button>
        </div>
        <ul class="list">${d.items.map((it, ii) => `
          <li class="row"><span class="grow">${esc(exercise(it.exerciseId).name)}</span>
            <input type="number" min="1" value="${it.sets}" style="width:62px" data-plan-field="sets" data-plan="${p.id}" data-day="${di}" data-item="${ii}" aria-label="Sets">
            <span class="muted">×</span>
            <input type="number" min="1" value="${it.reps}" style="width:62px" data-plan-field="reps" data-plan="${p.id}" data-day="${di}" data-item="${ii}" aria-label="Reps">
            <button class="icon-btn" data-action="item-del" data-plan="${p.id}" data-day="${di}" data-item="${ii}" aria-label="Remove">✕</button></li>`).join('')}
        </ul>
        <p class="muted small-text">Numbers are sets × reps.</p>
        <button class="btn small ghost" data-action="item-add" data-plan="${p.id}" data-day="${di}">+ Add exercise</button>
      </div>`).join('')}
    <button class="btn ghost block" data-action="day-add" data-plan="${p.id}" style="margin-bottom:10px">+ Add day</button>
    <button class="btn danger block" data-action="plan-del" data-plan="${p.id}">Delete plan</button>`;
}

// ---------------- PROGRESS ----------------
function viewProgress() {
  const now = Date.now();
  const thisWeek = state.workouts.filter(w => w.end >= weekStart(now)).length;
  const lastW = state.bodyWeight[state.bodyWeight.length - 1];
  const usedIds = [...new Set(state.workouts.flatMap(w => w.entries.filter(en => en.sets.some(s => s.done && s.weight)).map(en => en.exerciseId)))];
  const pbs = personalBests();
  const chosen = progressExercise && usedIds.includes(progressExercise) ? progressExercise : usedIds[0];
  return `
    <div class="tiles">
      <div class="tile"><div class="label">This week</div><div class="value">${thisWeek}</div><div class="muted small-text">workouts</div></div>
      <div class="tile"><div class="label">All time</div><div class="value">${state.workouts.length}</div><div class="muted small-text">workouts</div></div>
      <div class="tile"><div class="label">Weight</div><div class="value">${lastW ? toUnit(lastW.kg) : '–'}</div><div class="muted small-text">${unit()}</div></div>
    </div>
    <div class="card"><h2>Body weight (${unit()})</h2>
      ${state.bodyWeight.length >= 2 ? '<div id="chart-weight"></div>' : '<p class="empty">Log your weight on 2 or more days to see a chart.</p>'}
      <form class="row" data-form="weight" style="margin-top:10px">
        <input type="number" name="w" step="0.1" min="0" inputmode="decimal" placeholder="Today's weight in ${unit()}" aria-label="Body weight in ${unit()}">
        <button class="btn small" type="submit">Save</button>
      </form>
    </div>
    <div class="card"><h2>Weight lifted per week (${unit()})</h2>
      ${state.workouts.length ? '<div id="chart-volume"></div>' : '<p class="empty">Finish a workout to see this chart.</p>'}
    </div>
    <div class="card"><h2>Exercise progress</h2>
      ${usedIds.length ? `
        <select data-field="progress-ex" aria-label="Choose exercise">${usedIds.map(id => `<option value="${id}" ${id === chosen ? 'selected' : ''}>${esc(exercise(id).name)}</option>`).join('')}</select>
        <p class="muted small-text">Heaviest weight you lifted in each workout.</p>
        <div id="chart-ex"></div>` : '<p class="empty">Log exercises with weights to see your progress here.</p>'}
    </div>
    <div class="card"><h2>🏆 Personal bests</h2>
      ${pbs.size ? `<ul class="list">${[...pbs.entries()].sort((a, b) => exercise(a[0]).name.localeCompare(exercise(b[0]).name)).map(([id, b]) => `
        <li class="row"><span class="grow">${esc(exercise(id).name)}</span><strong>${toUnit(b.weight)} ${unit()} × ${b.reps}</strong>
        <span class="muted small-text">${shortDate(b.date)}</span></li>`).join('')}</ul>` : '<p class="empty">Your best sets will appear here.</p>'}
    </div>
    <div class="card"><h2>Steps, last 14 days</h2><div id="chart-steps"></div></div>`;
}
let progressExercise = null;

function drawProgressCharts() {
  const u = unit();
  const wEl = $('#chart-weight');
  if (wEl) {
    const pts = state.bodyWeight.map(b => ({ x: keyToMs(b.date), y: toUnit(b.kg) }));
    lineChart(wEl, pts, { fmt: v => `${v} ${u}`, dateFmt: shortDate, name: 'Body weight', ariaLabel: 'Body weight over time' });
  }
  const vEl = $('#chart-volume');
  if (vEl) {
    const weeks = [];
    const start = weekStart(Date.now());
    for (let i = 7; i >= 0; i--) {
      const ws = new Date(start); ws.setDate(ws.getDate() - i * 7);
      const we = new Date(ws); we.setDate(we.getDate() + 7);
      const vol = state.workouts.filter(w => w.end >= ws.getTime() && w.end < we.getTime()).reduce((a, w) => a + workoutVolume(w), 0);
      weeks.push({ label: shortDate(ws.getTime()), key: `Week of ${shortDate(ws.getTime())}`, value: Math.round(toUnit(vol)) });
    }
    barChart(vEl, weeks, { fmt: v => `${fmtNum(v)} ${u}`, name: `Lifted (${u})`, ariaLabel: 'Weight lifted per week, last 8 weeks' });
  }
  const eEl = $('#chart-ex');
  if (eEl) {
    const id = $('[data-field="progress-ex"]').value;
    const pts = state.workouts.map(w => {
      const en = w.entries.find(x => x.exerciseId === id);
      const best = en ? Math.max(0, ...en.sets.filter(s => s.done && s.weight).map(s => s.weight)) : 0;
      return best ? { x: w.end, y: toUnit(best) } : null;
    }).filter(Boolean);
    if (pts.length >= 2) lineChart(eEl, pts, { fmt: v => `${v} ${u}`, dateFmt: shortDate, name: exercise(id).name, ariaLabel: `${exercise(id).name} heaviest weight over time` });
    else eEl.innerHTML = `<p class="empty">Do this exercise in 2 or more workouts to see a chart. Best so far: ${pts[0] ? pts[0].y + ' ' + u : '–'}</p>`;
  }
  const sEl = $('#chart-steps');
  if (sEl) {
    const bars = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = todayKey(d);
      bars.push({ label: String(d.getDate()), key: longDate(d.getTime()), value: state.days[k]?.steps || 0 });
    }
    barChart(sEl, bars, { fmt: v => `${fmtNum(v)} steps`, name: 'Steps', ariaLabel: 'Steps per day, last 14 days' });
  }
}

// ---------------- TIMER ----------------
let timerTab = 'rest';
function viewTimer() {
  const s = state.settings;
  const iv = s.interval || { work: 40, rest: 20, rounds: 8 };
  return `
    <div class="seg" role="tablist">
      <button class="${timerTab === 'rest' ? 'on' : ''}" data-action="timer-tab" data-tab="rest" role="tab">Rest timer</button>
      <button class="${timerTab === 'interval' ? 'on' : ''}" data-action="timer-tab" data-tab="interval" role="tab">Interval timer</button>
    </div>
    ${timerTab === 'rest' ? `
      <div class="card">
        <div class="timer-face"><div class="phase rest">Rest</div><div class="count" id="rest-face">${fmtClock(s.restSeconds)}</div></div>
        <div class="preset-row">${[30, 60, 90, 120, 180].map(n => `<button class="btn ghost" data-action="rest-start" data-sec="${n}">${fmtClock(n)}</button>`).join('')}</div>
        <button class="btn danger block" data-action="rest-stop">Stop</button>
        <p class="muted small-text" style="margin-top:12px">Tip: the rest timer starts by itself when you tick off a set in a workout (${s.restSeconds} s, change it in Settings).</p>
      </div>` : `
      <div class="card">
        <div class="timer-face">
          <div class="phase" id="int-phase">Ready</div>
          <div class="count" id="int-count">${fmtClock(iv.work)}</div>
          <div class="muted" id="int-round">${iv.rounds} rounds</div>
        </div>
        <div id="int-setup">
          <div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
            <label class="field"><span>Work (sec)</span><input type="number" min="5" id="iv-work" value="${iv.work}"></label>
            <label class="field"><span>Rest (sec)</span><input type="number" min="0" id="iv-rest" value="${iv.rest}"></label>
            <label class="field"><span>Rounds</span><input type="number" min="1" id="iv-rounds" value="${iv.rounds}"></label>
          </div>
          <button class="btn block" data-action="int-start">Start</button>
        </div>
        <div id="int-run" class="grid2" hidden>
          <button class="btn ghost" data-action="int-pause" id="int-pause">Pause</button>
          <button class="btn danger" data-action="int-stop">Stop</button>
        </div>
      </div>`}`;
}

function drawTimer() {
  const rf = $('#rest-face');
  if (rf) rf.textContent = rest.endAt ? (rest.endAt > Date.now() ? fmtClock((rest.endAt - Date.now()) / 1000) : 'Go!') : fmtClock(state.settings.restSeconds);
  const ph = $('#int-phase');
  if (!ph) return;
  const running = interval.running;
  $('#int-setup').hidden = running;
  $('#int-run').hidden = !running;
  if (running) {
    const p = interval.phases[interval.index];
    ph.textContent = interval.paused ? 'Paused' : p.label;
    ph.className = 'phase ' + p.kind;
    $('#int-count').textContent = fmtClock(intervalLeft());
    $('#int-round').textContent = p.round ? `Round ${p.round} of ${interval.rounds}` : 'Starting soon';
    $('#int-pause').textContent = interval.paused ? 'Resume' : 'Pause';
  } else {
    ph.className = 'phase';
    ph.textContent = interval.justFinished ? 'Done! 🎉' : 'Ready';
  }
}

// ---------------- SETTINGS ----------------
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (route().name === 'settings') refresh(); });

function viewSettings() {
  const s = state.settings;
  const custom = state.exercises.filter(e => e.custom);
  return `
    <div class="card"><h2>Goals</h2>
      <div class="grid2">
        <label class="field"><span>Water goal (glasses)</span><input type="number" min="1" data-setting="waterGoal" value="${s.waterGoal}"></label>
        <label class="field"><span>Glass size (ml)</span><input type="number" min="50" data-setting="glassMl" value="${s.glassMl}"></label>
        <label class="field"><span>Step goal</span><input type="number" min="100" data-setting="stepGoal" value="${s.stepGoal}"></label>
        <label class="field"><span>Calorie goal (kcal)</span><input type="number" min="100" data-setting="calorieGoal" value="${s.calorieGoal}"></label>
      </div>
    </div>
    <div class="card"><h2>Workouts</h2>
      <div class="grid2">
        <label class="field"><span>Weight unit</span>
          <select data-setting="unit"><option value="kg" ${s.unit === 'kg' ? 'selected' : ''}>Kilograms (kg)</option><option value="lb" ${s.unit === 'lb' ? 'selected' : ''}>Pounds (lb)</option></select></label>
        <label class="field"><span>Rest between sets (sec)</span><input type="number" min="10" data-setting="restSeconds" value="${s.restSeconds}"></label>
      </div>
    </div>
    <div class="card"><h2>My exercises</h2>
      ${custom.length ? `<ul class="list">${custom.map(e => `<li class="row"><span class="grow">${esc(e.name)} <span class="tag">${esc(e.group)}</span></span>
        <button class="icon-btn" data-action="ex-del" data-id="${e.id}" aria-label="Delete ${esc(e.name)}">✕</button></li>`).join('')}</ul>`
        : '<p class="muted small-text">Exercises you create while picking one will show up here.</p>'}
    </div>
    <div class="card"><h2>Install on your phone</h2>
      ${installPrompt ? '<button class="btn block" data-action="install">Install FitLog</button>'
        : `<p class="muted small-text" style="margin:0">On Android (Chrome): tap the ⋮ menu, then <strong>Add to Home screen</strong> or <strong>Install app</strong>.<br>
           On iPhone (Safari): tap Share, then <strong>Add to Home Screen</strong>.</p>`}
    </div>
    <div class="card"><h2>Backup</h2>
      <p class="muted small-text">Your data is saved on this device only. Download a backup now and then, or to move your data to another device.</p>
      <div class="grid2">
        <button class="btn ghost" data-action="export">Download backup</button>
        <label class="btn ghost">Restore backup<input type="file" accept=".json,application/json" data-field="import" hidden></label>
      </div>
    </div>
    <button class="btn danger block" data-action="reset">Delete all my data</button>
    <p class="muted small-text" style="text-align:center;margin-top:18px">FitLog v1.0</p>`;
}

// ---------------- Screen table ----------------
const VIEWS = { today: viewToday, workout: viewWorkout, plans: viewPlans, plan: viewPlan, progress: viewProgress, timer: viewTimer, settings: viewSettings };

function startClocks() {
  const tick = () => document.querySelectorAll('.clock[data-since]').forEach(c => { c.textContent = fmtClock((Date.now() - Number(c.dataset.since)) / 1000); });
  tick();
  const t = setInterval(tick, 1000);
  cleanup = () => clearInterval(t);
}
const AFTER = {
  today: startClocks,
  workout: startClocks,
  progress: drawProgressCharts,
  timer: () => {
    interval.onTick = drawTimer;
    drawTimer();
    const t = setInterval(drawTimer, 250);
    cleanup = () => { clearInterval(t); interval.onTick = null; };
  },
};

// ---------------- Exercise picker ----------------
function pickExercise(onPick) {
  const dlg = $('#dialog');
  const groups = ['Chest', 'Back', 'Shoulders', 'Legs', 'Arms', 'Core', 'Cardio', 'Other'];
  dlg.innerHTML = `
    <div class="dlg-head"><h3>Add exercise</h3><button class="icon-btn" data-close aria-label="Close">✕</button></div>
    <div class="dlg-body">
      <input type="search" id="pick-q" placeholder="Search, e.g. squat" aria-label="Search exercises" autocomplete="off">
      <ul class="list pick-list" id="pick-list" style="margin-top:8px"></ul>
      <div id="pick-new" hidden class="card" style="background:var(--surface-2);margin-top:8px">
        <p style="margin:0 0 8px">Create “<strong id="pick-new-name"></strong>”</p>
        <div class="row"><select id="pick-group" aria-label="Muscle group">${groups.map(g => `<option>${g}</option>`).join('')}</select>
          <button class="btn small" id="pick-create">Create</button></div>
      </div>
    </div>`;
  const q = dlg.querySelector('#pick-q'), list = dlg.querySelector('#pick-list');
  const draw = () => {
    const term = q.value.trim().toLowerCase();
    const found = state.exercises.filter(e => !term || e.name.toLowerCase().includes(term) || e.group.toLowerCase().includes(term))
      .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
    list.innerHTML = found.map(e => `<li data-id="${e.id}" tabindex="0"><span class="grow">${esc(e.name)}</span><span class="tag">${esc(e.group)}</span></li>`).join('')
      || '<li class="muted">No match.</li>';
    const exact = state.exercises.some(e => e.name.toLowerCase() === term);
    dlg.querySelector('#pick-new').hidden = !term || exact;
    dlg.querySelector('#pick-new-name').textContent = q.value.trim();
  };
  const done = id => { dlg.close(); onPick(id); };
  q.addEventListener('input', draw);
  list.addEventListener('click', e => { const li = e.target.closest('li[data-id]'); if (li) done(li.dataset.id); });
  list.addEventListener('keydown', e => { const li = e.target.closest('li[data-id]'); if (li && e.key === 'Enter') done(li.dataset.id); });
  dlg.querySelector('#pick-create').addEventListener('click', () => {
    const name = q.value.trim();
    if (!name) return;
    const ex = { id: 'my-' + uid(), name, group: dlg.querySelector('#pick-group').value, custom: true };
    state.exercises.push(ex); save();
    done(ex.id);
  });
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  draw();
  dlg.showModal();
  if (matchMedia('(min-width: 700px)').matches) q.focus();
}

function pickPlanDay() {
  const dlg = $('#dialog');
  dlg.innerHTML = `
    <div class="dlg-head"><h3>Choose a plan day</h3><button class="icon-btn" data-close aria-label="Close">✕</button></div>
    <div class="dlg-body">${state.plans.map(p => `
      <p class="section-title">${esc(p.name)}</p>
      <ul class="list pick-list">${p.days.filter(d => d.items.length).map(d => `
        <li data-plan="${p.id}" data-day="${d.id}" tabindex="0"><span class="grow"><strong>${esc(d.name)}</strong>
          <span class="muted small-text"> · ${d.items.length} exercises</span></span></li>`).join('') || '<li class="muted">No days with exercises yet.</li>'}</ul>`).join('')
      || '<p class="empty">You have no plans yet. Make one in the Plans tab.</p>'}
    </div>`;
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.querySelectorAll('li[data-plan]').forEach(li => li.addEventListener('click', () => { dlg.close(); startPlanDay(li.dataset.plan, li.dataset.day); }));
  dlg.showModal();
}

function startPlanDay(planId, dayId) {
  const p = state.plans.find(x => x.id === planId);
  const d = p?.days.find(x => x.id === dayId);
  if (!d) return;
  startWorkout(d.name, d.items.map(it => newEntry(it.exerciseId, it.sets, it.reps)), planId, dayId);
}

// ---------------- Button actions ----------------
const getSet = key => { const [ei, si] = key.split('.').map(Number); return state.active.entries[ei].sets[si]; };

const ACTIONS = {
  // Today
  water: b => { const d = day(); d.water = Math.max(0, d.water + Number(b.dataset.n)); save(); refresh(); },
  'food-del': b => { const d = day(); d.food = d.food.filter(f => f.id !== b.dataset.id); save(); refresh(); },

  // Workouts
  'start-empty': () => startWorkout('Workout', []),
  'start-plan-day': b => startPlanDay(b.dataset.plan, b.dataset.day),
  'pick-plan-day': () => pickPlanDay(),
  'ex-add': () => pickExercise(id => { state.active.entries.push(newEntry(id)); save(); refresh(); }),
  'ex-remove': b => {
    const en = state.active.entries[Number(b.dataset.i)];
    if (en.sets.some(s => s.done) && !confirm(`Remove ${exercise(en.exerciseId).name} and its sets?`)) return;
    state.active.entries.splice(Number(b.dataset.i), 1); save(); refresh();
  },
  'set-add': b => {
    const en = state.active.entries[Number(b.dataset.i)];
    const last = en.sets[en.sets.length - 1] || { weight: '', reps: '' };
    en.sets.push({ weight: last.weight, reps: last.reps, done: false }); save(); refresh();
  },
  'set-remove': b => { state.active.entries[Number(b.dataset.i)].sets.pop(); save(); refresh(); },
  'set-done': b => {
    const s = getSet(b.dataset.set);
    if (!s.done && !s.reps) { toast('Type how many reps you did first'); return; }
    s.done = !s.done; save(); refresh();
    if (s.done) startRest(state.settings.restSeconds);
  },
  finish: () => {
    const a = state.active;
    const doneSets = a.entries.reduce((n, en) => n + en.sets.filter(s => s.done).length, 0);
    if (!doneSets) { if (confirm('No sets are ticked off yet. Cancel this workout instead?')) ACTIONS['cancel-workout'](null, true); return; }
    a.end = Date.now();
    a.entries = a.entries.map(en => ({ ...en, sets: en.sets.filter(s => s.done) })).filter(en => en.sets.length);
    const pbBefore = personalBests();
    state.workouts.push(a);
    state.active = null;
    // Move the plan on to the next day.
    if (a.planId && state.nextPlanDay?.planId === a.planId) {
      const plan = state.plans.find(p => p.id === a.planId);
      const idx = plan ? plan.days.findIndex(d => d.id === a.dayId) : -1;
      if (plan && idx >= 0) state.nextPlanDay.dayIndex = (idx + 1) % plan.days.length;
    }
    const pbAfter = personalBests();
    const newPbs = [...pbAfter.entries()].filter(([id, b]) => !pbBefore.has(id) ? false : b.score > pbBefore.get(id).score).length;
    save(); stopRest();
    toast(`Workout saved 💪 ${plural(doneSets, 'set')}${newPbs ? ` · ${plural(newPbs, 'new personal best')} 🏆` : ''}`);
    refresh(); window.scrollTo(0, 0);
  },
  'cancel-workout': (b, sure) => {
    if (!sure && !confirm('Cancel this workout? Nothing from it will be saved.')) return;
    state.active = null; save(); stopRest(); refresh();
  },
  'workout-del': b => {
    if (!confirm('Delete this workout from your history?')) return;
    state.workouts = state.workouts.filter(w => w.id !== b.dataset.id); save(); refresh();
  },

  // Plans
  'plan-new': () => {
    const p = { id: uid(), name: 'My plan', days: [{ id: uid(), name: 'Day 1', items: [] }] };
    state.plans.push(p);
    if (!nextPlanDay()) state.nextPlanDay = { planId: p.id, dayIndex: 0 };
    save(); location.hash = `#/plan/${p.id}`;
  },
  'plan-current': b => { state.nextPlanDay = { planId: b.dataset.plan, dayIndex: 0 }; save(); refresh(); toast('Plan set as current'); },
  'plan-del': b => {
    if (!confirm('Delete this plan? Your workout history stays.')) return;
    state.plans = state.plans.filter(p => p.id !== b.dataset.plan);
    if (state.nextPlanDay?.planId === b.dataset.plan) state.nextPlanDay = state.plans[0] ? { planId: state.plans[0].id, dayIndex: 0 } : null;
    save(); location.hash = '#/plans';
  },
  'day-add': b => {
    const p = state.plans.find(x => x.id === b.dataset.plan);
    p.days.push({ id: uid(), name: `Day ${p.days.length + 1}`, items: [] }); save(); refresh();
  },
  'day-del': b => {
    const p = state.plans.find(x => x.id === b.dataset.plan);
    if (!confirm(`Delete “${p.days[Number(b.dataset.day)].name}”?`)) return;
    p.days.splice(Number(b.dataset.day), 1);
    if (state.nextPlanDay?.planId === p.id) state.nextPlanDay.dayIndex = 0;
    save(); refresh();
  },
  'item-add': b => {
    const d = state.plans.find(x => x.id === b.dataset.plan).days[Number(b.dataset.day)];
    pickExercise(id => { d.items.push({ exerciseId: id, sets: 3, reps: 10 }); save(); refresh(); });
  },
  'item-del': b => {
    const d = state.plans.find(x => x.id === b.dataset.plan).days[Number(b.dataset.day)];
    d.items.splice(Number(b.dataset.item), 1); save(); refresh();
  },

  // Timer
  'timer-tab': b => { timerTab = b.dataset.tab; refresh(); },
  'rest-start': b => startRest(Number(b.dataset.sec)),
  'rest-stop': () => stopRest(),
  'rest-add': b => addRest(Number(b.dataset.sec)),
  'int-start': () => {
    const work = Math.max(5, Number($('#iv-work').value) || 40);
    const restSec = Math.max(0, Number($('#iv-rest').value) || 0);
    const rounds = Math.max(1, Math.round(Number($('#iv-rounds').value) || 1));
    state.settings.interval = { work, rest: restSec, rounds }; save();
    interval.justFinished = false;
    startInterval({ work, rest: restSec, rounds });
  },
  'int-pause': () => pauseInterval(),
  'int-stop': () => stopInterval(),

  // Settings
  'ex-del': b => {
    const used = state.workouts.some(w => w.entries.some(en => en.exerciseId === b.dataset.id))
      || state.plans.some(p => p.days.some(d => d.items.some(it => it.exerciseId === b.dataset.id)));
    if (used) { toast('This exercise is used in a plan or workout, so it can’t be deleted'); return; }
    state.exercises = state.exercises.filter(e => e.id !== b.dataset.id); save(); refresh();
  },
  install: async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; refresh(); },
  export: () => {
    const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `fitlog-backup-${todayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  reset: () => {
    if (!confirm('Delete ALL your workouts, plans and logs on this device? This cannot be undone.')) return;
    stopRest(); resetAll(); toast('All data deleted'); location.hash = '#/today'; refresh();
  },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b || b.disabled) return;
  unlockAudio();
  ACTIONS[b.dataset.action]?.(b);
});

// Typing into fields: update the data straight away, without redrawing (so the keyboard stays open).
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.set && state.active) {
    const s = getSet(t.dataset.set);
    if (t.dataset.field === 'weight') s.weight = fromUnit(num(t.value));
    else s.reps = num(t.value) === '' ? '' : Math.max(0, Math.round(num(t.value)));
    save();
  } else if (t.dataset.field === 'workout-name' && state.active) {
    state.active.name = t.value.trim() || 'Workout'; save();
  } else if (t.dataset.planField) {
    const p = state.plans.find(x => x.id === t.dataset.plan);
    if (!p) return;
    const f = t.dataset.planField;
    if (f === 'name') p.name = t.value.trim() || 'My plan';
    else if (f === 'day-name') p.days[Number(t.dataset.day)].name = t.value.trim() || `Day ${Number(t.dataset.day) + 1}`;
    else {
      const v = Math.max(1, Math.round(num(t.value) || 1));
      p.days[Number(t.dataset.day)].items[Number(t.dataset.item)][f] = v;
    }
    save();
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.setting) {
    const k = t.dataset.setting;
    if (k === 'unit') state.settings.unit = t.value;
    else { const v = num(t.value); if (v !== '' && v > 0) state.settings[k] = Math.round(v); }
    save(); toast('Saved');
    if (k === 'unit') refresh();
  } else if (t.dataset.field === 'progress-ex') {
    progressExercise = t.value; drawProgressCharts();
  } else if (t.dataset.field === 'import' && t.files[0]) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!confirm('Replace everything on this device with this backup?')) return;
        replaceAll(data); toast('Backup restored'); refresh();
      } catch (err) { toast('That file is not a FitLog backup'); }
    };
    reader.readAsText(t.files[0]);
    t.value = '';
  }
});

document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const kind = f.dataset.form;
  if (kind === 'steps') {
    const v = num(f.steps.value);
    if (v === '') return toast('Type your step count');
    day().steps = Math.max(0, Math.round(v)); save(); refresh(); toast('Steps saved');
  } else if (kind === 'food') {
    const kcal = num(f.kcal.value);
    if (kcal === '' || kcal < 0) return toast('Type the calories (kcal)');
    day().food.push({ id: uid(), name: f.name.value.trim() || 'Food', kcal: Math.round(kcal) }); save(); refresh();
  } else if (kind === 'weight') {
    const v = num(f.w.value);
    if (v === '' || v <= 0) return toast('Type your weight');
    const k = todayKey();
    state.bodyWeight = state.bodyWeight.filter(b => b.date !== k);
    state.bodyWeight.push({ date: k, kg: Math.round(fromUnit(v) * 100) / 100 });
    state.bodyWeight.sort((a, b) => a.date.localeCompare(b.date));
    save(); refresh(); toast('Weight saved');
  }
});

// ---------------- Start ----------------
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline mode not available', err));
}
