// Reads the phone's step count from Health Connect (Android only).
// Health Connect collects steps from the phone and from apps like Mi Fitness, Samsung Health
// or Google Fit, and lets the user decide which apps may read them.
//
// The native module is loaded lazily, so the web version and Expo Go (which don't have it)
// never touch it and simply report "unsupported".
import { Platform } from 'react-native';

import { dayKey, keyToMs } from '@/lib/util';

type HC = typeof import('react-native-health-connect');

export type StepsSupport = 'unsupported' | 'needsInstall' | 'needsUpdate' | 'ready';

const STEPS_PERMISSION = { accessType: 'read', recordType: 'Steps' } as const;

let hc: HC | null | undefined;
function lib(): HC | null {
  if (hc !== undefined) return hc;
  if (Platform.OS !== 'android') return (hc = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    hc = require('react-native-health-connect') as HC;
  } catch {
    hc = null; // e.g. running inside Expo Go
  }
  return hc;
}

let initialized = false;
async function ready(): Promise<HC | null> {
  const h = lib();
  if (!h) return null;
  if (!initialized) initialized = await h.initialize();
  return initialized ? h : null;
}

/** Can this phone give us steps at all? */
export async function stepsSupport(): Promise<StepsSupport> {
  const h = lib();
  if (!h) return 'unsupported';
  try {
    const status = await h.getSdkStatus();
    if (status === h.SdkAvailabilityStatus.SDK_AVAILABLE) return 'ready';
    if (status === h.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needsUpdate';
    return 'needsInstall';
  } catch {
    return 'unsupported';
  }
}

/** Has the user already allowed FitLog to read steps? */
export async function hasStepsPermission(): Promise<boolean> {
  try {
    const h = await ready();
    if (!h) return false;
    const granted = await h.getGrantedPermissions();
    return granted.some(p => p.recordType === 'Steps' && p.accessType === 'read');
  } catch {
    return false;
  }
}

/** Shows Health Connect's "Allow FitLog to read steps?" screen. Returns true if allowed. */
export async function askStepsPermission(): Promise<boolean> {
  const h = await ready();
  if (!h) return false;
  const granted = await h.requestPermission([STEPS_PERMISSION]);
  return granted.some(p => p.recordType === 'Steps' && p.accessType === 'read');
}

/** Opens Health Connect, where the user can manage apps and permissions. */
export function openHealthConnect() {
  try {
    lib()?.openHealthConnectSettings();
  } catch {
    // nothing we can do
  }
}

/** Opens the Play Store page for Health Connect (older phones only). */
export const HEALTH_CONNECT_STORE_URL = 'market://details?id=com.google.android.apps.healthdata';

/**
 * Step totals for the last `days` days (today included), keyed by 'YYYY-MM-DD'.
 * Health Connect removes duplicates when several apps count the same steps.
 */
export async function readDailySteps(days: number): Promise<Record<string, number>> {
  const h = await ready();
  if (!h) throw new Error('Health Connect is not available');
  const out: Record<string, number> = {};
  const today = dayKey();
  for (let i = days - 1; i >= 0; i--) {
    const start = new Date(keyToMs(today));
    start.setDate(start.getDate() - i);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const res = await h.aggregateRecord({
      recordType: 'Steps',
      timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: (i === 0 ? new Date() : end).toISOString() },
    });
    out[dayKey(start.getTime())] = Math.round(res.COUNT_TOTAL ?? 0);
  }
  return out;
}
