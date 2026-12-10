// "Count my steps automatically" — kept on this device only (each phone has its own
// step counter), so it is stored separately from the synced app data.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useApp } from '@/store/useApp';

import { askStepsPermission, hasStepsPermission, readDailySteps } from './steps';

/** How many days back to read (the Progress chart shows 14). */
const DAYS_BACK = 14;

type AutoSteps = {
  enabled: boolean;
  /** When steps were last read from the phone. */
  lastRead: number | null;
  /** True while reading. */
  busy: boolean;
  /** Set when the permission was taken away in Health Connect. */
  lostPermission: boolean;
  /** Most steps seen on any day in the last read — 0 means "no step data on this phone yet". */
  bestDay: number;
};

export const useAutoSteps = create<AutoSteps>()(
  persist(
    (): AutoSteps => ({ enabled: false, lastRead: null, busy: false, lostPermission: false, bestDay: 0 }),
    {
      name: 'fitlog-auto-steps',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: s => ({ enabled: s.enabled, lastRead: s.lastRead, lostPermission: s.lostPermission, bestDay: s.bestDay }),
    },
  ),
);

let running: Promise<void> | null = null;

/** Reads the latest step totals into the app (if automatic steps are on). */
export function refreshSteps(): Promise<void> {
  if (!useAutoSteps.getState().enabled) return Promise.resolve();
  running ??= (async () => {
    useAutoSteps.setState({ busy: true });
    try {
      if (!(await hasStepsPermission())) {
        useAutoSteps.setState({ lostPermission: true });
        return;
      }
      const byDay = await readDailySteps(DAYS_BACK);
      useApp.getState().importSteps(byDay);
      useAutoSteps.setState({ lastRead: Date.now(), lostPermission: false, bestDay: Math.max(0, ...Object.values(byDay)) });
    } catch {
      // Health Connect can be briefly unavailable (e.g. while it updates); try again next time.
    } finally {
      useAutoSteps.setState({ busy: false });
      running = null;
    }
  })();
  return running;
}

/** Turns automatic steps on: asks for permission first. Returns false if the user said no. */
export async function enableAutoSteps(): Promise<boolean> {
  const ok = (await hasStepsPermission()) || (await askStepsPermission());
  if (!ok) return false;
  useAutoSteps.setState({ enabled: true, lostPermission: false });
  await refreshSteps();
  return true;
}

export function disableAutoSteps() {
  useAutoSteps.setState({ enabled: false, lostPermission: false });
}
