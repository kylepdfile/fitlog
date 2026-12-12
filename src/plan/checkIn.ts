// The weekly check-in. A formula can only guess what someone burns (two people the same size can
// be hundreds of kcal apart), so after the first 2 weeks FitLog compares real weigh-ins with the
// plan once a week and, if needed, suggests a small change to the food goal.
//  - It looks at the trend (a straight line through the last 3 weeks of weigh-ins), not single days.
//  - It only suggests a change when the difference is bigger than normal day-to-day ups and downs.
//  - It closes half the gap at a time, never more than 200 kcal, never below the safe minimum.
//  - It always asks first.
// Checked by tests/checkin.test.ts on every build.
import { dayKey, keyToMs } from '@/lib/util';
import { kcalBounds, KCAL_PER_KG, makePlan } from './planMath';
import type { BodyWeightEntry, DayLog, Profile } from '@/store/types';

const DAY = 86_400_000;
/** Weigh-ins from this many days back are used. */
export const CHECK_DAYS = 21;
/** The first check-in comes this many days after the plan was made, then once a week. */
export const FIRST_CHECK_DAYS = 14;
export const CHECK_EVERY_DAYS = 7;
/** The biggest change one check-in suggests (kcal a day). */
export const MAX_CHANGE = 200;
/** Day-to-day weight goes up and down at least this much (kg): water, salt, food in the tummy. */
const SCALE_NOISE_KG = 0.35;

export type CheckInKind = 'onTrack' | 'less' | 'more' | 'lowest' | 'weigh';

export interface CheckIn {
  kind: CheckInKind;
  /** The weigh-ins used (oldest first). */
  points: { ms: number; kg: number }[];
  /** The trend line: kg at `fromMs`, and kg a day after that. */
  trend?: { fromMs: number; kg: number; perDay: number };
  /** Real change in kg a week (negative = losing). */
  perWeek?: number;
  /** Change along the trend over the last 2 weeks (kg). */
  twoWeeksKg?: number;
  /** The plan's kg a week. */
  planPerWeek: number;
  /** Food goal now and after the suggested change (kcal a day). */
  kcalNow: number;
  kcalNext: number;
  /** kcal a day more (+) or less (−). 0 when nothing changes. */
  change: number;
  /** Days with food logged in the last 14. */
  foodDays: number;
  /** Losing more than 1% of body weight a week (too fast, even if it's the plan). */
  tooFast: boolean;
}

const daysBetween = (a: number, b: number) => Math.round((startOfDay(b) - startOfDay(a)) / DAY);
const startOfDay = (ms: number) => keyToMs(dayKey(ms));

/** Is a check-in waiting? From 2 weeks after the plan was made, once a week. */
export function checkInDue(profile: Profile | null, lastCheckIn: string | undefined, now = Date.now()): boolean {
  if (!profile) return false;
  if (daysBetween(profile.createdAt, now) < FIRST_CHECK_DAYS) return false;
  // A check-in from before this plan was made doesn't count.
  if (!lastCheckIn || keyToMs(lastCheckIn) < startOfDay(profile.createdAt)) return true;
  return daysBetween(keyToMs(lastCheckIn), now) >= CHECK_EVERY_DAYS;
}

/** The day of the next check-in (ms), after one done today. */
export const nextCheckIn = (now = Date.now()) => startOfDay(now) + CHECK_EVERY_DAYS * DAY + DAY / 2;

/** Least-squares line through the points (x in days). */
function fitLine(pts: { x: number; y: number }[]) {
  const n = pts.length;
  const mx = pts.reduce((a, p) => a + p.x, 0) / n;
  const my = pts.reduce((a, p) => a + p.y, 0) / n;
  const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  const slope = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / sxx;
  const sse = pts.reduce((a, p) => a + (p.y - (my + slope * (p.x - mx))) ** 2, 0);
  const sd = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;
  // How sure the slope is. Never trust it more than normal scale ups and downs allow.
  const se = Math.max(sd, SCALE_NOISE_KG) / Math.sqrt(sxx);
  return { slope, se, df: n - 2, at: (x: number) => my + slope * (x - mx) };
}

/** How many "se"s a difference must be before it's real (95% sure, t-table), for few or many weigh-ins. FitLog asks for a bit more (x1.25), so a change is suggested only when it's clear. */
function sureFactor(df: number) {
  const t = [12.71, 12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23];
  return df < t.length ? t[df] : df < 15 ? 2.15 : df < 25 ? 2.08 : 2.0;
}

const round50 = (n: number) => Math.round(n / 50) * 50;

export function weeklyCheckIn({ profile, weights, days, kcalNow, now = Date.now() }: {
  profile: Profile;
  weights: BodyWeightEntry[];
  days: Record<string, DayLog>;
  kcalNow: number;
  now?: number;
}): CheckIn {
  const today = startOfDay(now);
  const from = today - (CHECK_DAYS - 1) * DAY;
  const points = weights
    .map(w => ({ ms: keyToMs(w.date), kg: w.kg }))
    .filter(w => w.ms >= from && w.ms <= today && w.kg > 0)
    .sort((a, b) => a.ms - b.ms);
  const plan = makePlan(profile);
  let foodDays = 0;
  for (let i = 0; i < 14; i++) if ((days[dayKey(today - i * DAY)]?.food.length ?? 0) > 0) foodDays++;
  const base = { points, planPerWeek: plan.perWeek, kcalNow, kcalNext: kcalNow, change: 0, foodDays, tooFast: false };

  // Enough weigh-ins? At least 3, over at least 10 days.
  if (points.length < 3 || daysBetween(points[0].ms, points[points.length - 1].ms) < 10) return { ...base, kind: 'weigh' };

  const line = fitLine(points.map(p => ({ x: (p.ms - from) / DAY, y: p.kg })));
  const perWeek = line.slope * 7;
  const seWeek = line.se * 7;
  const lastKg = line.at((today - from) / DAY);
  const trend = { fromMs: from, kg: line.at(0), perDay: line.slope };
  const shown = { ...base, trend, perWeek, twoWeeksKg: line.slope * 14 };

  const gap = perWeek - plan.perWeek; // + means heavier than planned, − lighter
  // Differences smaller than this are just normal ups and downs on the scale.
  const margin = Math.max(0.2, 1.25 * sureFactor(line.df) * seWeek);
  // Clearly losing more than 1% of body weight a week (too fast, even if it's the plan).
  const tooFast = perWeek < -0.01 * lastKg - margin / 2;
  let change = Math.abs(gap) <= margin ? 0 : -(gap * (KCAL_PER_KG / 7)) / 2;
  if (tooFast && change < 100) change = 100; // losing too fast: always eat a bit more
  change = Math.max(-MAX_CHANGE, Math.min(MAX_CHANGE, round50(change)));
  if (change === 0) return { ...shown, kind: 'onTrack', tooFast };

  const { min, max } = kcalBounds(profile);
  const next = Math.max(Math.min(kcalNow + change, Math.max(max, kcalNow)), Math.min(min, kcalNow + Math.max(change, 0)));
  const real = next - kcalNow;
  if (change < 0 && real > -50) return { ...shown, kind: 'lowest', tooFast };
  if (change > 0 && real < 50) return { ...shown, kind: 'onTrack', tooFast };
  return { ...shown, kind: real < 0 ? 'less' : 'more', kcalNext: next, change: real, tooFast };
}
