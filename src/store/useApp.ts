// FitLog's data store: everything the app saves, plus every action that changes it.
// Saved on the device with AsyncStorage. Every change is also stamped with a time and marked
// "dirty" so the sync engine (src/sync) can send it to the cloud when the person is signed in.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { dayKey, uid } from '@/lib/util';
import { aimProtein } from '@/plan/coach';
import { rebuildMealPlan, withTotals } from '@/plan/mealPlan';
import { planGoalUpdate } from '@/plan/planGoal';
import { makePlan } from '@/plan/planMath';
import { allKeys, applyKey } from '@/sync/keys';
import { BUILT_IN_EXERCISES, PLAN_TEMPLATES, planFromTemplate } from './library';
import type { AppData, Challenge, DayLog, Exercise, FoodItem, HandRecord, MealPlan, Measure, MyFood, MyMeal, Plan, PlanMeal, Profile, RecordGoal, Settings, SyncMeta, Workout, WorkoutEntry, WorkoutSet } from './types';

const DATA_VERSION = 3;

function defaultSettings(): Settings {
  const loc = getLocales()[0];
  const us = loc?.measurementSystem === 'us' || loc?.regionCode === 'US';
  return {
    language: 'auto',
    weightUnit: us ? 'lb' : 'kg',
    distanceUnit: us || loc?.measurementSystem === 'uk' ? 'mi' : 'km',
    // Food labels in South Africa, Australia and New Zealand show kilojoules.
    energyUnit: ['ZA', 'AU', 'NZ'].includes(loc?.regionCode ?? '') ? 'kJ' : 'kcal',
    waterGoalMl: 2000,
    glassMl: 250,
    stepGoal: 10000,
    calorieGoal: 2200,
    proteinGoal: 120,
    restSeconds: 90,
    interval: { work: 40, rest: 20, rounds: 8 },
    photoBackgrounds: true,
    workoutView: 'focus',
  };
}

export const freshSync = (): SyncMeta => ({ stamps: {}, tombs: {}, dirty: {}, cursor: null, userId: null, lastSync: null });

/** Ids for the starter plans are the same on every device, so they don't show up twice after syncing. */
function starterIds(key: string) {
  let n = 0;
  return () => `tpl-${key}${n++ ? '-' + (n - 1) : ''}`;
}

export function freshData(): AppData {
  const plans = PLAN_TEMPLATES.slice(0, 2).map(t => ({ ...planFromTemplate(t, starterIds(t.key)), updatedAt: 0 }));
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
    profile: null,
    myFoods: [],
    myMeals: [],
    mealPlan: null,
    challenges: [],
    recordGoals: [],
    handRecords: [],
    measures: {},
    sync: freshSync(),
  };
}

// ---------- Sync bookkeeping (used inside immer `set`) ----------
/** Remember that `key` changed now, so it gets sent to the cloud. */
function touch(s: AppData, key: string) {
  const m = s.sync;
  // Always move forward in time, even if the clock jumped back.
  m.stamps[key] = Math.max(Date.now(), (m.stamps[key] ?? 0) + 1, (m.tombs[key] ?? 0) + 1);
  delete m.tombs[key];
  m.dirty[key] = 1;
}
/** Remember that `key` was deleted, so other devices delete it too. */
function tomb(s: AppData, key: string) {
  const m = s.sync;
  m.tombs[key] = Math.max(Date.now(), (m.stamps[key] ?? 0) + 1, (m.tombs[key] ?? 0) + 1);
  delete m.stamps[key];
  m.dirty[key] = 1;
}
/** Replace all data with `next` and record the difference as changes (used by restore and delete-all). */
function replaceData(s: AppData, next: AppData) {
  const before = new Set(allKeys(s));
  const after = new Set(allKeys(next));
  const sync = s.sync;
  Object.assign(s, next, { sync, active: s.active });
  for (const k of before) if (!after.has(k)) tomb(s, k);
  for (const k of after) touch(s, k);
}

/** A change from the cloud: { key, data, updated_at, deleted }. */
export interface RemoteRecord {
  key: string;
  data: unknown;
  updated_at: number;
  deleted: boolean;
}

const emptyDay = (): DayLog => ({ waterMl: 0, steps: 0, food: [] });

export type FinishResult = { sets: number; newBests: number } | null;

interface Actions {
  // settings
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  // daily logs
  addWater: (ml: number) => void;
  setSteps: (steps: number) => void;
  /** Saves step totals from the phone (Health Connect). Only days whose count changed are touched. */
  importSteps: (byDay: Record<string, number>) => void;
  addFood: (food: Omit<FoodItem, 'id' | 'time'>) => void;
  /** Adds several foods at once (a saved meal, or what was said out loud). */
  addFoods: (foods: Omit<FoodItem, 'id' | 'time'>[]) => void;
  removeFood: (id: string) => void;
  logBodyWeight: (kg: number) => void;
  removeBodyWeight: (date: string) => void;
  /** Saves today's measurements (cm). Empty boxes clear that measurement for the day. */
  saveMeasure: (m: Measure, date?: string) => void;
  // challenges and records
  saveChallenge: (c: Omit<Challenge, 'id' | 'updatedAt'> & { id?: string }) => string;
  deleteChallenge: (id: string) => void;
  /** Adds to (or with `set`, replaces) what you did by hand for a challenge on a day. */
  logChallenge: (id: string, amount: number, day?: string, set?: boolean) => void;
  saveRecordGoal: (g: Omit<RecordGoal, 'id' | 'updatedAt' | 'createdAt'> & { id?: string }) => string;
  deleteRecordGoal: (id: string) => void;
  saveHandRecord: (r: Omit<HandRecord, 'id' | 'updatedAt'> & { id?: string }) => string;
  deleteHandRecord: (id: string) => void;
  // your own foods and meals
  saveMyFood: (food: Omit<MyFood, 'id' | 'updatedAt'> & { id?: string }) => string;
  deleteMyFood: (id: string) => void;
  saveMyMeal: (meal: Omit<MyMeal, 'id' | 'updatedAt'> & { id?: string }) => string;
  deleteMyMeal: (id: string) => void;
  // personal plan
  setProfile: (p: Profile) => void;
  // exercises
  addCustomExercise: (ex: Omit<Exercise, 'id' | 'custom'>) => string;
  deleteCustomExercise: (id: string) => boolean;
  // workouts
  startWorkout: (name: string, entries: WorkoutEntry[], planId?: string, dayId?: string) => boolean;
  /** "Start workout": the clock starts now. */
  beginWorkout: () => void;
  renameActive: (name: string) => void;
  addEntry: (entry: WorkoutEntry) => void;
  removeEntry: (index: number) => void;
  addSet: (entryIndex: number) => void;
  removeSet: (entryIndex: number) => void;
  updateSet: (entryIndex: number, setIndex: number, patch: Partial<WorkoutSet>) => void;
  /** "It went as planned": ticks every set that has its numbers filled in. */
  markAllDone: () => number;
  finishWorkout: (newBests: number) => FinishResult;
  cancelWorkout: () => void;
  deleteWorkout: (id: string) => void;
  // plans
  addPlanFromTemplate: (key: string) => string | undefined;
  createPlan: (name: string, dayName: string) => string;
  updatePlan: (id: string, fn: (p: Plan) => void) => void;
  deletePlan: (id: string) => void;
  setCurrentPlan: (planId: string, dayIndex?: number) => void;
  /** Saves a plan made from the Plans questions (replacing the last one made that way) and makes it current. */
  saveMadePlan: (plan: Omit<Plan, 'updatedAt'>) => void;
  // meal plan
  saveMealPlan: (plan: MealPlan) => void;
  replacePlanMeal: (day: number, index: number, meal: PlanMeal) => void;
  replacePlanDay: (day: number, meals: PlanMeal[]) => void;
  /** Lets the food goal follow the plan maths (unless the person typed their own). See src/plan/planGoal.ts. */
  refreshPlanGoal: () => void;
  /** Ends the weekly check-in: changes the food goal by `change` kcal (0 = no change), and/or adds steps. */
  finishCheckIn: (change: number, moreSteps?: number) => void;
  // data
  importAll: (data: unknown) => void;
  resetAll: () => void;
  // sync (used by src/sync)
  applyRemote: (rows: RemoteRecord[], takeEqual?: boolean) => void;
  markSent: (sent: Record<string, number>) => void;
  setSyncMeta: (patch: Partial<Pick<SyncMeta, 'cursor' | 'userId' | 'lastSync'>>) => void;
  clearLocal: () => void;
}

export type AppState = AppData & Actions & { hydrated: boolean };

export const useApp = create<AppState>()(
  persist(
    immer((set, get) => ({
      ...freshData(),
      hydrated: false,

      setSetting: (key, value) => set(s => { s.settings[key] = value; touch(s, 'settings'); }),

      addWater: ml => set(s => {
        const k = dayKey();
        const d = (s.days[k] ??= emptyDay());
        d.waterMl = Math.max(0, d.waterMl + ml);
        touch(s, 'day:' + k);
      }),
      setSteps: steps => set(s => {
        const k = dayKey();
        (s.days[k] ??= emptyDay()).steps = Math.max(0, Math.round(steps));
        touch(s, 'day:' + k);
      }),
      importSteps: byDay => set(s => {
        for (const [k, n] of Object.entries(byDay)) {
          const steps = Math.max(0, Math.round(n));
          const d = s.days[k];
          // Don't create empty days or wipe a typed-in number with a 0 from the phone.
          if (steps === 0 || d?.steps === steps) continue;
          (s.days[k] ??= emptyDay()).steps = steps;
          touch(s, 'day:' + k);
        }
      }),
      addFood: food => set(s => {
        const id = uid();
        (s.days[dayKey()] ??= emptyDay()).food.push({ ...food, id, time: Date.now() });
        touch(s, 'food:' + id);
      }),
      addFoods: foods => set(s => {
        const d = (s.days[dayKey()] ??= emptyDay());
        const now = Date.now();
        foods.forEach((food, i) => {
          const id = uid();
          d.food.push({ ...food, id, time: now + i });
          touch(s, 'food:' + id);
        });
      }),
      removeFood: id => set(s => {
        for (const d of Object.values(s.days)) {
          const i = d.food.findIndex(f => f.id === id);
          if (i >= 0) { d.food.splice(i, 1); tomb(s, 'food:' + id); }
        }
      }),
      logBodyWeight: kg => set(s => {
        const k = dayKey();
        s.bodyWeight = s.bodyWeight.filter(b => b.date !== k);
        s.bodyWeight.push({ date: k, kg: Math.round(kg * 100) / 100 });
        s.bodyWeight.sort((a, b) => a.date.localeCompare(b.date));
        touch(s, 'bw:' + k);
      }),
      removeBodyWeight: date => set(s => {
        if (!s.bodyWeight.some(b => b.date === date)) return;
        s.bodyWeight = s.bodyWeight.filter(b => b.date !== date);
        tomb(s, 'bw:' + date);
      }),

      saveMeasure: (m, date = dayKey()) => set(s => {
        s.measures ??= {};
        const clean: Measure = {};
        for (const [k, v] of Object.entries(m) as [keyof Measure, number | undefined][]) if (v && v > 0) clean[k] = Math.round(v * 10) / 10;
        if (Object.keys(clean).length) {
          s.measures[date] = clean;
          touch(s, 'measure:' + date);
        } else if (s.measures[date]) {
          delete s.measures[date];
          tomb(s, 'measure:' + date);
        }
      }),

      saveChallenge: c => {
        const id = c.id ?? uid();
        set(s => {
          s.challenges ??= [];
          const item: Challenge = { ...c, id, updatedAt: Date.now() };
          const i = s.challenges.findIndex(x => x.id === id);
          if (i >= 0) s.challenges[i] = item;
          else s.challenges.push(item);
          touch(s, 'challenge:' + id);
        });
        return id;
      },
      deleteChallenge: id => set(s => {
        if (!s.challenges?.some(c => c.id === id)) return;
        s.challenges = s.challenges.filter(c => c.id !== id);
        tomb(s, 'challenge:' + id);
      }),
      logChallenge: (id, amount, day = dayKey(), replace = false) => set(s => {
        const c = s.challenges?.find(x => x.id === id);
        if (!c) return;
        c.log ??= {};
        const next = Math.max(0, (replace ? 0 : (c.log[day] ?? 0)) + amount);
        if (next) c.log[day] = next;
        else delete c.log[day];
        c.updatedAt = Date.now();
        touch(s, 'challenge:' + id);
      }),
      saveRecordGoal: g => {
        const id = g.id ?? uid();
        set(s => {
          s.recordGoals ??= [];
          const i = s.recordGoals.findIndex(x => x.id === id);
          const item: RecordGoal = { ...g, id, createdAt: i >= 0 ? s.recordGoals[i].createdAt : Date.now(), updatedAt: Date.now() };
          if (i >= 0) s.recordGoals[i] = item;
          else s.recordGoals.push(item);
          touch(s, 'rgoal:' + id);
        });
        return id;
      },
      deleteRecordGoal: id => set(s => {
        if (!s.recordGoals?.some(g => g.id === id)) return;
        s.recordGoals = s.recordGoals.filter(g => g.id !== id);
        tomb(s, 'rgoal:' + id);
      }),
      saveHandRecord: r => {
        const id = r.id ?? uid();
        set(s => {
          s.handRecords ??= [];
          const item: HandRecord = { ...r, id, updatedAt: Date.now() };
          const i = s.handRecords.findIndex(x => x.id === id);
          if (i >= 0) s.handRecords[i] = item;
          else s.handRecords.push(item);
          touch(s, 'hrec:' + id);
        });
        return id;
      },
      deleteHandRecord: id => set(s => {
        if (!s.handRecords?.some(r => r.id === id)) return;
        s.handRecords = s.handRecords.filter(r => r.id !== id);
        tomb(s, 'hrec:' + id);
      }),

      saveMyFood: food => {
        const id = food.id ?? uid();
        set(s => {
          const item: MyFood = { ...food, id, updatedAt: Date.now() };
          const i = s.myFoods.findIndex(f => f.id === id);
          if (i >= 0) s.myFoods[i] = item;
          else s.myFoods.push(item);
          touch(s, 'myfood:' + id);
        });
        return id;
      },
      deleteMyFood: id => set(s => {
        if (!s.myFoods.some(f => f.id === id)) return;
        s.myFoods = s.myFoods.filter(f => f.id !== id);
        tomb(s, 'myfood:' + id);
      }),
      saveMyMeal: meal => {
        const id = meal.id ?? uid();
        set(s => {
          const item: MyMeal = { ...meal, id, updatedAt: Date.now() };
          const i = s.myMeals.findIndex(m => m.id === id);
          if (i >= 0) s.myMeals[i] = item;
          else s.myMeals.push(item);
          touch(s, 'mymeal:' + id);
        });
        return id;
      },
      deleteMyMeal: id => set(s => {
        if (!s.myMeals.some(m => m.id === id)) return;
        s.myMeals = s.myMeals.filter(m => m.id !== id);
        tomb(s, 'mymeal:' + id);
      }),
      setProfile: p => set(s => {
        s.profile = p;
        touch(s, 'profile');
      }),

      addCustomExercise: ex => {
        const id = 'my-' + uid();
        set(s => { s.customExercises.push({ ...ex, id, custom: true }); touch(s, 'ex:' + id); });
        return id;
      },
      deleteCustomExercise: id => {
        const s = get();
        const used =
          s.workouts.some(w => w.entries.some(e => e.exerciseId === id)) ||
          !!s.active?.entries.some(e => e.exerciseId === id) ||
          s.plans.some(p => p.days.some(d => d.items.some(i => i.exerciseId === id)));
        if (used) return false;
        set(st => { st.customExercises = st.customExercises.filter(e => e.id !== id); tomb(st, 'ex:' + id); });
        return true;
      },

      startWorkout: (name, entries, planId, dayId) => {
        if (get().active) return false;
        const now = Date.now();
        set(s => { s.active = { id: uid(), name, start: now, started: false, planId, dayId, entries, updatedAt: now }; });
        return true;
      },
      beginWorkout: () => set(s => {
        if (!s.active || s.active.started !== false) return;
        s.active.start = Date.now();
        s.active.started = true;
      }),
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
        // Ticking off a set before tapping "Start workout" starts the clock too.
        if (patch.done && s.active?.started === false) {
          s.active.start = Date.now();
          s.active.started = true;
        }
        const st = s.active?.entries[ei]?.sets[si];
        if (st) Object.assign(st, patch);
      }),
      markAllDone: () => {
        let n = 0;
        set(s => {
          for (const e of s.active?.entries ?? []) {
            const kind = findExercise(e.exerciseId, s.customExercises).kind;
            for (const st of e.sets) {
              if (st.done) continue;
              const ready = kind === 'time' ? !!st.seconds : kind === 'cardio' ? !!(st.distance || st.seconds) : !!st.reps;
              if (ready) { st.done = true; n++; }
            }
          }
        });
        return n;
      },
      finishWorkout: newBests => {
        const a = get().active;
        if (!a) return null;
        const sets = a.entries.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0);
        if (!sets) return null;
        set(s => {
          const w = s.active!;
          w.end = Date.now();
          delete w.started;
          w.updatedAt = w.end;
          w.entries = w.entries.map(e => ({ ...e, sets: e.sets.filter(x => x.done) })).filter(e => e.sets.length);
          s.workouts.push(w);
          s.active = null;
          touch(s, 'workout:' + w.id);
          // Move the current plan on to its next day.
          if (w.planId && s.currentPlan?.planId === w.planId) {
            const plan = s.plans.find(p => p.id === w.planId);
            const idx = plan ? plan.days.findIndex(d => d.id === w.dayId) : -1;
            if (plan && idx >= 0) {
              s.currentPlan.dayIndex = (idx + 1) % plan.days.length;
              touch(s, 'currentPlan');
            }
          }
        });
        return { sets, newBests };
      },
      cancelWorkout: () => set(s => { s.active = null; }),
      deleteWorkout: id => set(s => {
        if (!s.workouts.some(w => w.id === id)) return;
        s.workouts = s.workouts.filter(w => w.id !== id);
        tomb(s, 'workout:' + id);
      }),

      addPlanFromTemplate: key => {
        const t = PLAN_TEMPLATES.find(x => x.key === key);
        if (!t) return undefined;
        const plan = planFromTemplate(t, uid);
        set(s => {
          s.plans.push(plan);
          touch(s, 'plan:' + plan.id);
          if (!s.currentPlan) {
            s.currentPlan = { planId: plan.id, dayIndex: 0 };
            touch(s, 'currentPlan');
          }
        });
        return plan.id;
      },
      createPlan: (name, dayName) => {
        const plan: Plan = { id: uid(), name, days: [{ id: uid(), name: dayName, items: [] }], updatedAt: Date.now() };
        set(s => {
          s.plans.push(plan);
          touch(s, 'plan:' + plan.id);
          if (!s.currentPlan) {
            s.currentPlan = { planId: plan.id, dayIndex: 0 };
            touch(s, 'currentPlan');
          }
        });
        return plan.id;
      },
      updatePlan: (id, fn) => set(s => {
        const p = s.plans.find(x => x.id === id);
        if (!p) return;
        fn(p);
        p.updatedAt = Date.now();
        touch(s, 'plan:' + id);
        if (s.currentPlan?.planId === id && s.currentPlan.dayIndex >= p.days.length) {
          s.currentPlan.dayIndex = 0;
          touch(s, 'currentPlan');
        }
      }),
      deletePlan: id => set(s => {
        if (!s.plans.some(p => p.id === id)) return;
        s.plans = s.plans.filter(p => p.id !== id);
        tomb(s, 'plan:' + id);
        if (s.currentPlan?.planId === id) {
          s.currentPlan = s.plans[0] ? { planId: s.plans[0].id, dayIndex: 0 } : null;
          touch(s, 'currentPlan');
        }
      }),
      setCurrentPlan: (planId, dayIndex = 0) => set(s => { s.currentPlan = { planId, dayIndex }; touch(s, 'currentPlan'); }),
      saveMadePlan: plan => {
        set(s => {
          for (const old of s.plans.filter(p => p.made)) tomb(s, 'plan:' + old.id);
          s.plans = s.plans.filter(p => !p.made);
          s.plans.push({ ...plan, updatedAt: Date.now() });
          touch(s, 'plan:' + plan.id);
          s.currentPlan = { planId: plan.id, dayIndex: 0 };
          touch(s, 'currentPlan');
          // The food maths counts this plan's workouts (days a week and minutes).
          if (s.profile && plan.made) {
            s.profile.workoutDays = plan.made.weekdays.length;
            s.profile.minutes = plan.made.minutes;
            touch(s, 'profile');
          }
        });
        get().refreshPlanGoal();
      },

      saveMealPlan: plan => set(s => { s.mealPlan = plan; touch(s, 'mealPlan'); }),
      refreshPlanGoal: () => set(s => {
        const up = planGoalUpdate(s);
        if (!up) return;
        s.settings.calorieGoal = up.calorieGoal;
        s.settings.autoKcal = up.calorieGoal;
        touch(s, 'settings');
        if (up.mealPlan) { s.mealPlan = up.mealPlan; touch(s, 'mealPlan'); }
      }),
      finishCheckIn: (change, moreSteps = 0) => set(s => {
        const st = s.settings;
        st.lastCheckIn = dayKey();
        if (change) {
          const old = st.calorieGoal;
          const next = old + change;
          // While the goal follows the maths, remember the change so the maths keeps it.
          if (st.autoKcal === old && s.profile) { st.autoKcal = next; st.kcalAdjust = next - makePlan(s.profile).kcal; }
          st.calorieGoal = next;
          if (s.mealPlan && s.mealPlan.kcal === old) { s.mealPlan = aimProtein(rebuildMealPlan(s.mealPlan, next), st.proteinGoal); touch(s, 'mealPlan'); }
        }
        if (moreSteps) st.stepGoal = Math.min(30_000, st.stepGoal + moreSteps);
        touch(s, 'settings');
      }),
      replacePlanDay: (day, meals) => set(s => {
        if (!s.mealPlan?.days[day]) return;
        s.mealPlan.days[day] = meals;
        s.mealPlan.updatedAt = Date.now();
        touch(s, 'mealPlan');
      }),
      replacePlanMeal: (day, index, meal) => set(s => {
        const list = s.mealPlan?.days[day];
        if (!list || !list[index]) return;
        list[index] = meal;
        s.mealPlan!.updatedAt = Date.now();
        touch(s, 'mealPlan');
      }),

      importAll: data => {
        const d = data as Partial<AppData>;
        if (!d || typeof d !== 'object' || !Array.isArray(d.workouts) || !Array.isArray(d.plans)) throw new Error('not a backup');
        const base = freshData();
        const next: AppData = { ...base, ...d, settings: { ...base.settings, ...(d.settings ?? {}) }, version: DATA_VERSION, sync: base.sync };
        set(s => replaceData(s, next));
      },
      resetAll: () => set(s => replaceData(s, freshData())),

      applyRemote: (rows, takeEqual = false) => set(s => {
        const m = s.sync;
        for (const r of rows) {
          const mine = Math.max(m.stamps[r.key] ?? 0, m.tombs[r.key] ?? 0);
          // The newest change wins. On a tie, keep what's here unless told otherwise.
          if (r.updated_at < mine || (r.updated_at === mine && !takeEqual)) continue;
          try {
            applyKey(s, r.key, r.deleted ? undefined : r.data);
          } catch {
            continue; // a broken record must never break the app
          }
          if (r.deleted) { m.tombs[r.key] = r.updated_at; delete m.stamps[r.key]; }
          else { m.stamps[r.key] = r.updated_at; delete m.tombs[r.key]; }
          delete m.dirty[r.key];
        }
        // If the current plan's plan was deleted elsewhere, fall back to another one (on this device only).
        if (s.currentPlan && !s.plans.some(p => p.id === s.currentPlan!.planId)) {
          s.currentPlan = s.plans[0] ? { planId: s.plans[0].id, dayIndex: 0 } : null;
        }
      }),
      markSent: sent => set(s => {
        const m = s.sync;
        for (const [k, at] of Object.entries(sent)) {
          // Only clear it if it hasn't changed again while it was being sent.
          if (Math.max(m.stamps[k] ?? 0, m.tombs[k] ?? 0) === at) delete m.dirty[k];
        }
      }),
      setSyncMeta: patch => set(s => { Object.assign(s.sync, patch); }),
      clearLocal: () => set(() => ({ ...freshData() })),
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
      // Data saved by an older version of the app: mark everything as changed so it all gets synced.
      migrate: (saved, version) => {
        const s = (saved ?? {}) as AppData;
        if (version < 2) {
          s.sync = freshSync();
          const now = Date.now();
          for (const k of allKeys({ ...freshData(), ...s })) {
            s.sync.stamps[k] = now;
            s.sync.dirty[k] = 1;
          }
        }
        // 1.7.2: meal totals now add up the same way as the food diary, so work out the saved plan's totals again.
        if (version < 3 && s.mealPlan) {
          s.mealPlan = { ...s.mealPlan, days: s.mealPlan.days.map(day => day.map(withTotals)) };
          if (version >= 2 && s.sync) {
            s.sync.stamps.mealPlan = Math.max(Date.now(), (s.sync.stamps.mealPlan ?? 0) + 1);
            s.sync.dirty.mealPlan = 1;
          }
        }
        return s;
      },
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<AppData>;
        return {
          ...current,
          ...s,
          settings: { ...current.settings, ...(s.settings ?? {}) },
          sync: { ...current.sync, ...(s.sync ?? {}) },
        };
      },
      onRehydrateStorage: () => () => {
        useApp.getState().refreshPlanGoal();
        useApp.setState({ hydrated: true });
      },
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

export { workoutVolume } from './stats';

/** The finished sets from the last time this exercise was done. */
export function lastSetsFor(workouts: Workout[], exerciseId: string): WorkoutSet[] {
  for (let i = workouts.length - 1; i >= 0; i--) {
    const e = workouts[i].entries.find(x => x.exerciseId === exerciseId);
    if (e && e.sets.some(s => s.done)) return e.sets.filter(s => s.done);
  }
  return [];
}
