// How FitLog's data is cut into separate pieces ("records") for cloud sync.
// Each piece has a key, e.g. 'workout:abc', 'food:xyz', 'day:2026-12-10', 'settings'.
// Small pieces mean two devices can change different things at the same time without losing either change.
import type { AppData, BodyWeightEntry, Challenge, CurrentPlan, DayLog, Exercise, FoodItem, HandRecord, MealPlan, Measure, MyFood, MyMeal, Plan, Profile, RecordGoal, Settings, Workout } from '@/store/types';

const emptyDay = (): DayLog => ({ waterMl: 0, steps: 0, food: [] });

const split = (key: string): [string, string] => {
  const i = key.indexOf(':');
  return i < 0 ? [key, ''] : [key.slice(0, i), key.slice(i + 1)];
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Every key the data currently has (the active, unfinished workout is never synced). */
export function allKeys(d: AppData): string[] {
  const keys = ['settings', 'currentPlan'];
  for (const e of d.customExercises) keys.push('ex:' + e.id);
  for (const p of d.plans) keys.push('plan:' + p.id);
  for (const w of d.workouts) keys.push('workout:' + w.id);
  for (const [date, day] of Object.entries(d.days)) {
    keys.push('day:' + date);
    for (const f of day.food) keys.push('food:' + f.id);
  }
  for (const b of d.bodyWeight) keys.push('bw:' + b.date);
  if (d.profile) keys.push('profile');
  for (const f of d.myFoods ?? []) keys.push('myfood:' + f.id);
  for (const m of d.myMeals ?? []) keys.push('mymeal:' + m.id);
  if (d.mealPlan) keys.push('mealPlan');
  for (const c of d.challenges ?? []) keys.push('challenge:' + c.id);
  for (const g of d.recordGoals ?? []) keys.push('rgoal:' + g.id);
  for (const r of d.handRecords ?? []) keys.push('hrec:' + r.id);
  for (const date of Object.keys(d.measures ?? {})) keys.push('measure:' + date);
  return keys;
}

/** The value to send to the cloud for a key, or undefined when it no longer exists here. */
export function readKey(d: AppData, key: string): unknown {
  const [kind, id] = split(key);
  switch (kind) {
    case 'settings':
      return d.settings;
    case 'currentPlan':
      return { plan: d.currentPlan }; // wrapped, so "no current plan" (null) is still a value
    case 'ex':
      return d.customExercises.find(e => e.id === id);
    case 'plan':
      return d.plans.find(p => p.id === id);
    case 'workout':
      return d.workouts.find(w => w.id === id);
    case 'day': {
      const day = d.days[id];
      return day ? { waterMl: day.waterMl, steps: day.steps } : undefined;
    }
    case 'food':
      for (const [date, day] of Object.entries(d.days)) {
        const f = day.food.find(x => x.id === id);
        if (f) return { ...f, date };
      }
      return undefined;
    case 'bw':
      return d.bodyWeight.find(b => b.date === id);
    case 'profile':
      return d.profile ?? undefined;
    case 'myfood':
      return d.myFoods?.find(f => f.id === id);
    case 'mymeal':
      return d.myMeals?.find(m => m.id === id);
    case 'mealPlan':
      return d.mealPlan ?? undefined;
    case 'challenge':
      return d.challenges?.find(c => c.id === id);
    case 'rgoal':
      return d.recordGoals?.find(g => g.id === id);
    case 'hrec':
      return d.handRecords?.find(r => r.id === id);
    case 'measure':
      return d.measures?.[id];
    default:
      return undefined;
  }
}

function upsert<T extends { id: string }>(list: T[], value: T) {
  const i = list.findIndex(x => x.id === value.id);
  if (i >= 0) list[i] = value;
  else list.push(value);
}

/**
 * Put a value that came from the cloud into the data (value undefined = it was deleted).
 * `d` is an immer draft. Values that look broken are ignored rather than crashing the app.
 */
export function applyKey(d: AppData, key: string, value: unknown) {
  const [kind, id] = split(key);
  const gone = value === undefined || value === null;
  switch (kind) {
    case 'settings':
      if (isObj(value)) d.settings = { ...d.settings, ...(value as Partial<Settings>) };
      return;
    case 'currentPlan':
      if (isObj(value) && 'plan' in value) d.currentPlan = (value.plan as CurrentPlan) ?? null;
      return;
    case 'ex':
      d.customExercises = d.customExercises.filter(e => e.id !== id);
      if (!gone && isObj(value)) d.customExercises.push({ ...(value as unknown as Exercise), id, custom: true });
      return;
    case 'plan':
      if (gone) d.plans = d.plans.filter(p => p.id !== id);
      else if (isObj(value) && Array.isArray(value.days)) upsert(d.plans, { ...(value as unknown as Plan), id });
      return;
    case 'workout':
      if (gone) d.workouts = d.workouts.filter(w => w.id !== id);
      else if (isObj(value) && Array.isArray(value.entries)) {
        upsert(d.workouts, { ...(value as unknown as Workout), id });
        d.workouts.sort((a, b) => a.start - b.start);
      }
      return;
    case 'day': {
      if (gone) {
        const day = d.days[id];
        if (day) { day.waterMl = 0; day.steps = 0; }
      } else if (isObj(value)) {
        const day = (d.days[id] ??= emptyDay());
        day.waterMl = Number(value.waterMl) || 0;
        day.steps = Number(value.steps) || 0;
      }
      return;
    }
    case 'food': {
      for (const day of Object.values(d.days)) {
        const i = day.food.findIndex(f => f.id === id);
        if (i >= 0) day.food.splice(i, 1);
      }
      if (!gone && isObj(value) && typeof value.date === 'string') {
        const { date, ...food } = value as unknown as FoodItem & { date: string };
        const day = (d.days[date] ??= emptyDay());
        day.food.push({ ...food, id });
        day.food.sort((a, b) => a.time - b.time);
      }
      return;
    }
    case 'bw':
      d.bodyWeight = d.bodyWeight.filter(b => b.date !== id);
      if (!gone && isObj(value) && typeof value.kg === 'number') {
        d.bodyWeight.push({ ...(value as unknown as BodyWeightEntry), date: id });
        d.bodyWeight.sort((a, b) => a.date.localeCompare(b.date));
      }
      return;
    case 'profile':
      if (gone) d.profile = null;
      else if (isObj(value) && typeof value.weightKg === 'number') d.profile = value as unknown as Profile;
      return;
    case 'myfood':
      d.myFoods = (d.myFoods ?? []).filter(f => f.id !== id);
      if (!gone && isObj(value) && typeof value.kcal === 'number') d.myFoods.push({ ...(value as unknown as MyFood), id });
      return;
    case 'mymeal':
      d.myMeals = (d.myMeals ?? []).filter(m => m.id !== id);
      if (!gone && isObj(value) && Array.isArray(value.items)) d.myMeals.push({ ...(value as unknown as MyMeal), id });
      return;
    case 'mealPlan':
      if (gone) d.mealPlan = null;
      else if (isObj(value) && Array.isArray(value.days) && value.days.length === 7) d.mealPlan = value as unknown as MealPlan;
      return;
    case 'challenge':
      d.challenges = (d.challenges ?? []).filter(c => c.id !== id);
      if (!gone && isObj(value) && typeof value.kind === 'string' && typeof value.start === 'string') d.challenges.push({ ...(value as unknown as Challenge), id });
      return;
    case 'rgoal':
      d.recordGoals = (d.recordGoals ?? []).filter(g => g.id !== id);
      if (!gone && isObj(value) && typeof value.exerciseId === 'string') d.recordGoals.push({ ...(value as unknown as RecordGoal), id });
      return;
    case 'hrec':
      d.handRecords = (d.handRecords ?? []).filter(r => r.id !== id);
      if (!gone && isObj(value) && typeof value.what === 'string') d.handRecords.push({ ...(value as unknown as HandRecord), id });
      return;
    case 'measure':
      d.measures ??= {};
      if (gone) delete d.measures[id];
      else if (isObj(value)) d.measures[id] = value as Measure;
      return;
    default:
      // A key from a newer version of FitLog: nothing to do here.
      return;
  }
}
