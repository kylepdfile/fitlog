// FitLog's data store: everything the app saves, plus every action that changes it.
// Saved on the device with AsyncStorage. Later this same store will sync to the cloud.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { dayKey, uid } from '@/lib/util';
import { BUILT_IN_EXERCISES, PLAN_TEMPLATES, planFromTemplate } from './library';
import type { AppData, DayLog, Exercise, FoodItem, Plan, Settings, Workout, WorkoutEntry, WorkoutSet } from './types';

const DATA_VERSION = 1;

function defaultSettings(): Settings {
  const loc = getLocales()[0];
  const us = loc?.measurementSystem === 'us' || loc?.regionCode === 'US';
  return {
    language: 'auto',
    weightUnit: us ? 'lb' : 'kg',
    distanceUnit: us || loc?.measurementSystem === 'uk' ? 'mi' : 'km',
    waterGoalMl: 2000,
    glassMl: 250,
    stepGoal: 10000,
    calorieGoal: 2200,
    proteinGoal: 120,
    restSeconds: 90,
    interval: { work: 40, rest: 20, rounds: 8 },
  };
}

export function freshData(): AppData {
  const plans = PLAN_TEMPLATES.slice(0, 2).map(t => planFromTemplate(t, uid));
  return {
    version: DATA_VERSION,
    settings: defaultSettings(),
    customExercises: [],
    plans,
    currentPlan: { planId: plans[0].id, dayIndex: 0 },
    workouts: [],
    active: null,
    days: {},
    bodyWeight: [],
  };
}

const emptyDay = (): DayLog => ({ waterMl: 0, steps: 0, food: [] });

export type FinishResult = { sets: number; newBests: number } | null;

interface Actions {
  // settings
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  // daily logs
  addWater: (ml: number) => void;
  setSteps: (steps: number) => void;
  addFood: (food: Omit<FoodItem, 'id' | 'time'>) => void;
  removeFood: (id: string) => void;
  logBodyWeight: (kg: number) => void;
  removeBodyWeight: (date: string) => void;
  // exercises
  addCustomExercise: (ex: Omit<Exercise, 'id' | 'custom'>) => string;
  deleteCustomExercise: (id: string) => boolean;
  // workouts
  startWorkout: (name: string, entries: WorkoutEntry[], planId?: string, dayId?: string) => boolean;
  renameActive: (name: string) => void;
  addEntry: (entry: WorkoutEntry) => void;
  removeEntry: (index: number) => void;
  addSet: (entryIndex: number) => void;
  removeSet: (entryIndex: number) => void;
  updateSet: (entryIndex: number, setIndex: number, patch: Partial<WorkoutSet>) => void;
  finishWorkout: (newBests: number) => FinishResult;
  cancelWorkout: () => void;
  deleteWorkout: (id: string) => void;
  // plans
  addPlanFromTemplate: (key: string) => string | undefined;
  createPlan: (name: string, dayName: string) => string;
  updatePlan: (id: string, fn: (p: Plan) => void) => void;
  deletePlan: (id: string) => void;
  setCurrentPlan: (planId: string, dayIndex?: number) => void;
  // data
  importAll: (data: unknown) => void;
  resetAll: () => void;
}

export type AppState = AppData & Actions & { hydrated: boolean };

export const useApp = create<AppState>()(
  persist(
    immer((set, get) => ({
      ...freshData(),
      hydrated: false,

      setSetting: (key, value) => set(s => { s.settings[key] = value; }),

      addWater: ml => set(s => {
        const d = (s.days[dayKey()] ??= emptyDay());
        d.waterMl = Math.max(0, d.waterMl + ml);
      }),
      setSteps: steps => set(s => { (s.days[dayKey()] ??= emptyDay()).steps = Math.max(0, Math.round(steps)); }),
      addFood: food => set(s => { (s.days[dayKey()] ??= emptyDay()).food.push({ ...food, id: uid(), time: Date.now() }); }),
      removeFood: id => set(s => {
        const d = s.days[dayKey()];
        if (d) d.food = d.food.filter(f => f.id !== id);
      }),
      logBodyWeight: kg => set(s => {
        const k = dayKey();
        s.bodyWeight = s.bodyWeight.filter(b => b.date !== k);
        s.bodyWeight.push({ date: k, kg: Math.round(kg * 100) / 100 });
        s.bodyWeight.sort((a, b) => a.date.localeCompare(b.date));
      }),
      removeBodyWeight: date => set(s => { s.bodyWeight = s.bodyWeight.filter(b => b.date !== date); }),

      addCustomExercise: ex => {
        const id = 'my-' + uid();
        set(s => { s.customExercises.push({ ...ex, id, custom: true }); });
        return id;
      },
      deleteCustomExercise: id => {
        const s = get();
        const used =
          s.workouts.some(w => w.entries.some(e => e.exerciseId === id)) ||
          !!s.active?.entries.some(e => e.exerciseId === id) ||
          s.plans.some(p => p.days.some(d => d.items.some(i => i.exerciseId === id)));
        if (used) return false;
        set(st => { st.customExercises = st.customExercises.filter(e => e.id !== id); });
        return true;
      },

      startWorkout: (name, entries, planId, dayId) => {
        if (get().active) return false;
        const now = Date.now();
        set(s => { s.active = { id: uid(), name, start: now, planId, dayId, entries, updatedAt: now }; });
        return true;
      },
      renameActive: name => set(s => { if (s.active) s.active.name = name; }),
      addEntry: entry => set(s => { s.active?.entries.push(entry); }),
      removeEntry: index => set(s => { s.active?.entries.splice(index, 1); }),
      addSet: i => set(s => {
        const e = s.active?.entries[i];
        if (!e) return;
        const last = e.sets[e.sets.length - 1];
        e.sets.push(last ? { ...last, done: false } : { done: false });
      }),
      removeSet: i => set(s => {
        const e = s.active?.entries[i];
        if (e && e.sets.length > 1) e.sets.pop();
      }),
      updateSet: (ei, si, patch) => set(s => {
        const st = s.active?.entries[ei]?.sets[si];
        if (st) Object.assign(st, patch);
      }),
      finishWorkout: newBests => {
        const a = get().active;
        if (!a) return null;
        const sets = a.entries.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0);
        if (!sets) return null;
        set(s => {
          const w = s.active!;
          w.end = Date.now();
          w.updatedAt = w.end;
          w.entries = w.entries.map(e => ({ ...e, sets: e.sets.filter(x => x.done) })).filter(e => e.sets.length);
          s.workouts.push(w);
          s.active = null;
          // Move the current plan on to its next day.
          if (w.planId && s.currentPlan?.planId === w.planId) {
            const plan = s.plans.find(p => p.id === w.planId);
            const idx = plan ? plan.days.findIndex(d => d.id === w.dayId) : -1;
            if (plan && idx >= 0) s.currentPlan.dayIndex = (idx + 1) % plan.days.length;
          }
        });
        return { sets, newBests };
      },
      cancelWorkout: () => set(s => { s.active = null; }),
      deleteWorkout: id => set(s => { s.workouts = s.workouts.filter(w => w.id !== id); }),

      addPlanFromTemplate: key => {
        const t = PLAN_TEMPLATES.find(x => x.key === key);
        if (!t) return undefined;
        const plan = planFromTemplate(t, uid);
        set(s => {
          s.plans.push(plan);
          if (!s.currentPlan) s.currentPlan = { planId: plan.id, dayIndex: 0 };
        });
        return plan.id;
      },
      createPlan: (name, dayName) => {
        const plan: Plan = { id: uid(), name, days: [{ id: uid(), name: dayName, items: [] }], updatedAt: Date.now() };
        set(s => {
          s.plans.push(plan);
          if (!s.currentPlan) s.currentPlan = { planId: plan.id, dayIndex: 0 };
        });
        return plan.id;
      },
      updatePlan: (id, fn) => set(s => {
        const p = s.plans.find(x => x.id === id);
        if (!p) return;
        fn(p);
        p.updatedAt = Date.now();
        if (s.currentPlan?.planId === id && s.currentPlan.dayIndex >= p.days.length) s.currentPlan.dayIndex = 0;
      }),
      deletePlan: id => set(s => {
        s.plans = s.plans.filter(p => p.id !== id);
        if (s.currentPlan?.planId === id) s.currentPlan = s.plans[0] ? { planId: s.plans[0].id, dayIndex: 0 } : null;
      }),
      setCurrentPlan: (planId, dayIndex = 0) => set(s => { s.currentPlan = { planId, dayIndex }; }),

      importAll: data => {
        const d = data as Partial<AppData>;
        if (!d || typeof d !== 'object' || !Array.isArray(d.workouts) || !Array.isArray(d.plans)) throw new Error('not a backup');
        const base = freshData();
        set(() => ({ ...base, ...d, settings: { ...base.settings, ...(d.settings ?? {}) }, version: DATA_VERSION }));
      },
      resetAll: () => set(() => ({ ...freshData() })),
    })),
    {
      name: 'fitlog-data',
      version: DATA_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      // Only save the data, not the functions or the `hydrated` flag.
      partialize: s => {
        const { hydrated, ...rest } = s;
        const data: Partial<AppState> = { ...rest };
        for (const k of Object.keys(data) as (keyof AppState)[]) if (typeof data[k] === 'function') delete data[k];
        return data as AppData;
      },
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<AppData>;
        return { ...current, ...s, settings: { ...current.settings, ...(s.settings ?? {}) } };
      },
      onRehydrateStorage: () => () => useApp.setState({ hydrated: true }),
    },
  ),
);

// ---------- Read helpers (pure functions, use inside useMemo) ----------
const builtInById = new Map(BUILT_IN_EXERCISES.map(e => [e.id, e]));
export function findExercise(id: string, custom: Exercise[]): Exercise {
  return builtInById.get(id) ?? custom.find(e => e.id === id) ?? { id, name: '?', group: 'other', equipment: 'none', kind: 'weight' };
}
export const allExercises = (custom: Exercise[]) => [...BUILT_IN_EXERCISES, ...custom];
export const dayLog = (days: Record<string, DayLog>, key = dayKey()) => days[key] ?? emptyDay();

export function workoutVolume(w: Workout) {
  let v = 0;
  for (const e of w.entries) for (const s of e.sets) if (s.done && s.weight && s.reps) v += s.weight * s.reps;
  return v;
}

/** The finished sets from the last time this exercise was done. */
export function lastSetsFor(workouts: Workout[], exerciseId: string): WorkoutSet[] {
  for (let i = workouts.length - 1; i >= 0; i--) {
    const e = workouts[i].entries.find(x => x.exerciseId === exerciseId);
    if (e && e.sets.some(s => s.done)) return e.sets.filter(s => s.done);
  }
  return [];
}
