// Reminder settings. Kept on this device only (each phone shows its own notifications),
// so they are stored separately from the synced app data.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { produce } from 'immer';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** How the reminders talk to you. */
export type Coach = 'friendly' | 'tough' | 'silly';
export const COACHES: Coach[] = ['friendly', 'tough', 'silly'];

export type MealKey = 'breakfast' | 'lunch' | 'dinner';
export const MEALS: MealKey[] = ['breakfast', 'lunch', 'dinner'];

/** Times are minutes after midnight (e.g. 8:30 = 510). */
export type Reminders = {
  coach: Coach;
  water: { on: boolean; from: number; to: number; everyHours: number };
  meals: Record<MealKey, { on: boolean; at: number }>;
  /** days: 0 = Sunday … 6 = Saturday */
  workout: { on: boolean; days: number[]; at: number };
  steps: { on: boolean; at: number };
  /** True when the phone isn't allowing FitLog to show notifications. */
  blocked: boolean;
  /** Android: false when reminders may arrive late (the "Alarms & reminders" permission is off). */
  onTime: boolean;
};

export const defaultReminders = (): Reminders => ({
  coach: 'friendly',
  water: { on: false, from: 9 * 60, to: 20 * 60, everyHours: 2 },
  meals: {
    breakfast: { on: false, at: 8 * 60 },
    lunch: { on: false, at: 12 * 60 + 30 },
    dinner: { on: false, at: 18 * 60 + 30 },
  },
  workout: { on: false, days: [1, 3, 5], at: 17 * 60 + 30 },
  steps: { on: false, at: 19 * 60 },
  blocked: false,
  onTime: true,
});

export const useReminders = create<Reminders>()(
  persist(defaultReminders, {
    name: 'fitlog-reminders',
    storage: createJSONStorage(() => AsyncStorage),
    version: 1,
  }),
);

/** Change reminder settings, e.g. editReminders(r => { r.water.on = true }). */
export const editReminders = (fn: (r: Reminders) => void) => useReminders.setState(s => produce(s, fn));

/** How many kinds of reminder are switched on (each meal counts as one). */
export const remindersOn = (r: Reminders) =>
  [r.water.on, r.steps.on, r.workout.on, ...MEALS.map(m => r.meals[m].on)].filter(Boolean).length;

export const anyReminderOn = (r: Reminders) => remindersOn(r) > 0;
