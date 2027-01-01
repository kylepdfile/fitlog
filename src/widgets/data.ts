// What the home screen widgets show, worked out from the saved app data. Kept free of React and
// phone-only code, so it can be tested and also run in the background when the app is closed.
import { dayKey } from '@/lib/util';
import { mealNameKey } from '@/plan/mealNames';
import { activeDays, dayStreak } from '@/store/stats';
import type { AppData, Meal } from '@/store/types';

export type WidgetWorkout =
  | { kind: 'active'; name: string }
  | { kind: 'ready'; name: string; exercises: number } // opened, but "Start workout" wasn't tapped yet
  | { kind: 'done'; name: string; minutes: number }
  | { kind: 'rest'; next: { name: string; weekday: number } | null }
  | { kind: 'todo'; name: string; exercises: number; planId: string; dayId: string }
  | { kind: 'none' };

export interface WidgetNumbers {
  steps: number;
  stepGoal: number;
  /** Eaten today, in kcal. */
  kcal: number;
  kcalGoal: number;
  waterMl: number;
  waterGoalMl: number;
  glassMl: number;
  streak: number;
  workout: WidgetWorkout;
  /** The next meal from the meal plan not eaten yet; null = no meal plan, 'done' = all eaten. */
  nextMeal: { slot: Meal; idea: string; kcal: number } | 'done' | null;
}

type Data = Pick<AppData, 'workouts' | 'days' | 'settings' | 'plans' | 'currentPlan' | 'active' | 'mealPlan'>;

/** Monday = 0 … Sunday = 6, like the plans' weekly schedule. */
const weekday = (ms: number) => (new Date(ms).getDay() + 6) % 7;

function workoutToday(d: Data, now: number): WidgetWorkout {
  if (d.active?.started === false) return { kind: 'ready', name: d.active.name, exercises: d.active.entries.length };
  if (d.active) return { kind: 'active', name: d.active.name };
  const today = dayKey(now);
  const done = d.workouts.filter(w => dayKey(w.end ?? w.start) === today);
  if (done.length) {
    const last = done[done.length - 1];
    const ms = done.reduce((a, w) => a + Math.max(0, (w.end ?? w.start) - w.start), 0);
    return { kind: 'done', name: last.name, minutes: Math.round(ms / 60000) };
  }
  const plan = d.plans.find(p => p.id === d.currentPlan?.planId);
  if (!plan || plan.days.length === 0) return { kind: 'none' };
  if (plan.schedule) {
    const wd = weekday(now);
    const id = plan.schedule[wd] ?? null;
    if (id === null) {
      // The next day in the week that has a workout.
      for (let i = 1; i <= 7; i++) {
        const nid = plan.schedule[(wd + i) % 7];
        const day = nid ? plan.days.find(x => x.id === nid) : undefined;
        if (day) return { kind: 'rest', next: { name: day.name, weekday: (wd + i) % 7 } };
      }
      return { kind: 'rest', next: null };
    }
    const day = plan.days.find(x => x.id === id);
    if (!day || day.items.length === 0) return { kind: 'none' };
    return { kind: 'todo', name: day.name, exercises: day.items.length, planId: plan.id, dayId: day.id };
  }
  const day = plan.days[Math.min(d.currentPlan?.dayIndex ?? 0, plan.days.length - 1)];
  if (!day || day.items.length === 0) return { kind: 'none' };
  return { kind: 'todo', name: day.name, exercises: day.items.length, planId: plan.id, dayId: day.id };
}

function nextMeal(d: Data, now: number): WidgetNumbers['nextMeal'] {
  if (!d.mealPlan) return null;
  const today = dayKey(now);
  const meals = d.mealPlan.days[weekday(now)] ?? [];
  if (meals.length === 0) return null;
  const eaten = new Set((d.days[today]?.food ?? []).map(f => f.planMeal).filter(Boolean));
  const i = meals.findIndex((_, k) => !eaten.has(`${today}#${k}`));
  if (i < 0) return 'done';
  return { slot: meals[i].slot, idea: meals[i].name ?? mealNameKey(meals[i]), kcal: meals[i].kcal };
}

export function widgetNumbers(d: Data, now = Date.now()): WidgetNumbers {
  const log = d.days[dayKey(now)];
  const s = d.settings;
  return {
    steps: log?.steps ?? 0,
    stepGoal: s.stepGoal,
    kcal: Math.round((log?.food ?? []).reduce((a, f) => a + f.kcal, 0)),
    kcalGoal: s.calorieGoal,
    waterMl: log?.waterMl ?? 0,
    waterGoalMl: s.waterGoalMl,
    glassMl: s.glassMl,
    streak: dayStreak(activeDays(d.workouts, d.days, s), now).days,
    workout: workoutToday(d, now),
    nextMeal: nextMeal(d, now),
  };
}
