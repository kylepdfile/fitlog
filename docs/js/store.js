// Saves and loads all app data in the browser (localStorage). Nothing leaves the device.

const KEY = 'fitlog-v1';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// Built-in exercises. Users can add their own.
const BUILT_IN = [
  ['Bench press', 'Chest'], ['Incline dumbbell press', 'Chest'], ['Push-up', 'Chest'], ['Chest fly', 'Chest'],
  ['Pull-up', 'Back'], ['Lat pulldown', 'Back'], ['Barbell row', 'Back'], ['Seated cable row', 'Back'], ['Deadlift', 'Back'],
  ['Overhead press', 'Shoulders'], ['Lateral raise', 'Shoulders'], ['Face pull', 'Shoulders'],
  ['Squat', 'Legs'], ['Leg press', 'Legs'], ['Romanian deadlift', 'Legs'], ['Lunge', 'Legs'], ['Leg curl', 'Legs'],
  ['Leg extension', 'Legs'], ['Calf raise', 'Legs'], ['Hip thrust', 'Legs'],
  ['Bicep curl', 'Arms'], ['Hammer curl', 'Arms'], ['Tricep pushdown', 'Arms'], ['Dips', 'Arms'], ['Skull crusher', 'Arms'],
  ['Plank', 'Core'], ['Crunch', 'Core'], ['Hanging leg raise', 'Core'], ['Russian twist', 'Core'],
  ['Running', 'Cardio'], ['Cycling', 'Cardio'], ['Jump rope', 'Cardio'], ['Rowing machine', 'Cardio'],
];

function slug(name) { return 'ex-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }

function freshState() {
  const exercises = BUILT_IN.map(([name, group]) => ({ id: slug(name), name, group }));
  const e = name => slug(name);
  const plan = {
    id: uid(), name: 'Starter 3-day (Push / Pull / Legs)',
    days: [
      { id: uid(), name: 'Day 1: Push', items: [
        { exerciseId: e('Bench press'), sets: 3, reps: 8 },
        { exerciseId: e('Overhead press'), sets: 3, reps: 10 },
        { exerciseId: e('Incline dumbbell press'), sets: 3, reps: 10 },
        { exerciseId: e('Lateral raise'), sets: 3, reps: 12 },
        { exerciseId: e('Tricep pushdown'), sets: 3, reps: 12 },
      ] },
      { id: uid(), name: 'Day 2: Pull', items: [
        { exerciseId: e('Deadlift'), sets: 3, reps: 5 },
        { exerciseId: e('Lat pulldown'), sets: 3, reps: 10 },
        { exerciseId: e('Barbell row'), sets: 3, reps: 10 },
        { exerciseId: e('Face pull'), sets: 3, reps: 15 },
        { exerciseId: e('Bicep curl'), sets: 3, reps: 12 },
      ] },
      { id: uid(), name: 'Day 3: Legs', items: [
        { exerciseId: e('Squat'), sets: 3, reps: 8 },
        { exerciseId: e('Romanian deadlift'), sets: 3, reps: 10 },
        { exerciseId: e('Leg press'), sets: 3, reps: 12 },
        { exerciseId: e('Calf raise'), sets: 3, reps: 15 },
        { exerciseId: e('Hanging leg raise'), sets: 3, reps: 12 },
      ] },
    ],
  };
  return {
    version: 1,
    settings: { unit: 'kg', waterGoal: 8, glassMl: 250, stepGoal: 10000, calorieGoal: 2200, restSeconds: 90 },
    exercises,
    plans: [plan],
    nextPlanDay: { planId: plan.id, dayIndex: 0 },
    workouts: [],          // finished workouts
    active: null,          // workout in progress
    days: {},              // 'YYYY-MM-DD' -> { water, steps, food: [{id,name,kcal}] }
    bodyWeight: [],        // [{ date: 'YYYY-MM-DD', kg }]
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshState();
    const s = JSON.parse(raw);
    // Fill in anything added in later versions.
    const base = freshState();
    for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
    s.settings = { ...base.settings, ...s.settings };
    return s;
  } catch (err) {
    console.error('Could not load data, starting fresh', err);
    return freshState();
  }
}

export let state = load();
const listeners = new Set();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (err) { console.error('Save failed', err); }
  listeners.forEach(fn => fn());
}
export function onChange(fn) { listeners.add(fn); }

export function replaceAll(newState) {
  const base = freshState();
  if (!newState || typeof newState !== 'object' || !Array.isArray(newState.workouts)) throw new Error('Not a FitLog backup file');
  state = { ...base, ...newState, settings: { ...base.settings, ...(newState.settings || {}) } };
  save();
}
export function resetAll() { state = freshState(); save(); }

// ---------- Helpers ----------
export function todayKey(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function day(key = todayKey()) {
  if (!state.days[key]) state.days[key] = { water: 0, steps: 0, food: [] };
  return state.days[key];
}
export function exercise(id) {
  return state.exercises.find(e => e.id === id) || { id, name: 'Unknown exercise', group: '' };
}

// Weight units: everything is stored in kg, shown in the user's unit.
export const LB = 2.20462;
export function toUnit(kg) {
  if (kg === '' || kg == null) return '';
  const v = state.settings.unit === 'lb' ? kg * LB : kg;
  return Math.round(v * 10) / 10;
}
export function fromUnit(v) {
  if (v === '' || v == null || isNaN(v)) return '';
  return state.settings.unit === 'lb' ? Number(v) / LB : Number(v);
}
export const unit = () => state.settings.unit;

// Total weight lifted in a workout (kg), counting only finished sets.
export function workoutVolume(w) {
  let v = 0;
  for (const en of w.entries) for (const s of en.sets) if (s.done && s.weight && s.reps) v += s.weight * s.reps;
  return v;
}

// Estimated one-rep max (Epley formula), a fair way to compare sets with different reps.
export const e1rm = (weight, reps) => (reps <= 1 ? weight : weight * (1 + reps / 30));

// Last finished sets for an exercise (to show "previous" while logging).
export function lastSetsFor(exerciseId) {
  for (let i = state.workouts.length - 1; i >= 0; i--) {
    const en = state.workouts[i].entries.find(x => x.exerciseId === exerciseId);
    if (en && en.sets.some(s => s.done)) return en.sets.filter(s => s.done);
  }
  return [];
}

// Best ever set per exercise.
export function personalBests() {
  const best = new Map();
  for (const w of state.workouts) {
    for (const en of w.entries) {
      for (const s of en.sets) {
        if (!s.done || !s.weight || !s.reps) continue;
        const score = e1rm(s.weight, s.reps);
        const cur = best.get(en.exerciseId);
        if (!cur || score > cur.score) best.set(en.exerciseId, { score, weight: s.weight, reps: s.reps, date: w.end });
      }
    }
  }
  return best;
}
