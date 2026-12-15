// Challenges you set yourself: how far you are, worked out from your data every time
// (steps, workouts, food and water count by themselves; the rest you add by hand).
import { dayKey, keyToMs } from '@/lib/util';
import type { AppData, Challenge, ChallengeKind } from '@/store/types';

type Data = Pick<AppData, 'workouts' | 'days' | 'settings' | 'customExercises'>;

const DAY = 86400000;

/** The day `n` days after `key` (works across daylight-saving changes). */
export function addDays(key: string, n: number) {
  const d = new Date(keyToMs(key));
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

/** Seconds to aim for on the `n`th day hit (0 = first), for challenges whose time grows. Rounded to 5 s. */
export function rampTarget(c: Pick<Challenge, 'ramp' | 'length'>, n: number) {
  if (!c.ramp) return 0;
  const [from, to] = c.ramp;
  const f = c.length > 1 ? Math.min(1, n / (c.length - 1)) : 1;
  return Math.round((from + (to - from) * f) / 5) * 5;
}

/** What counts on one day: steps, reps/seconds, ml, workouts, grams of protein, or 1 for a tick. */
export function dayAmount(c: Challenge, data: Data, key: string): number {
  const day = data.days[key];
  const byHand = c.log?.[key] ?? 0;
  switch (c.kind) {
    case 'steps':
      return day?.steps ?? 0;
    case 'water':
      return day?.waterMl ?? 0;
    case 'protein':
      return Math.round((day?.food ?? []).reduce((a, f) => a + (f.protein ?? 0), 0));
    case 'workouts':
      return data.workouts.filter(w => dayKey(w.start) === key).length + byHand;
    case 'tick':
      return byHand;
    case 'reps': {
      let n = byHand;
      if (c.exerciseId)
        for (const w of data.workouts) {
          if (dayKey(w.start) !== key) continue;
          for (const e of w.entries) if (e.exerciseId === c.exerciseId) for (const s of e.sets) if (s.done) n += s.reps ?? s.seconds ?? 0;
        }
      return n;
    }
  }
}

/** What you need on a day for it to count. */
export function dayGoal(c: Challenge, data: Data): number {
  if (c.kind === 'protein') return data.settings.proteinGoal;
  if (c.kind === 'workouts' || c.kind === 'tick') return 1;
  return c.target ?? 1;
}

export interface ChallengeStatus {
  /** Days hit (daily challenges) or weeks done (weekly ones). */
  done: number;
  /** How many are needed. */
  need: number;
  finished: boolean;
  /** The day it was finished (YYYY-MM-DD). */
  finishedOn?: string;
  /** Today: how much so far, and how much is needed. */
  today: number;
  todayGoal: number;
  todayHit: boolean;
  /** Weekly challenges: this week's count and which week it is (1-based). */
  weekCount?: number;
  week?: number;
  /** Which of the challenge's days were hit, in order (for the little boxes). */
  hitDays: string[];
  /** The challenge hasn't started yet. */
  notYet: boolean;
}

export function challengeStatus(c: Challenge, data: Data, now = Date.now()): ChallengeStatus {
  const today = dayKey(now);
  const notYet = c.start > today;
  const hitDays: string[] = [];
  const isHit = (key: string) => {
    const goal = c.ramp ? 1 : dayGoal(c, data);
    return dayAmount(c, data, key) >= goal;
  };
  // Look at each day from the start until today (but stop once it's finished).
  const last = c.stoppedAt ? dayKey(c.stoppedAt) < today ? dayKey(c.stoppedAt) : today : today;
  const span = notYet ? 0 : Math.max(0, Math.round((keyToMs(last) - keyToMs(c.start)) / DAY)) + 1;

  if (c.perWeek) {
    let weeksDone = 0;
    let finishedOn: string | undefined;
    let weekCount = 0;
    let week = 1;
    let counted = 0;
    for (let i = 0; i < span; i++) {
      const key = addDays(c.start, i);
      const w = Math.floor(i / 7);
      if (w + 1 !== week) {
        week = w + 1;
        counted = 0;
      }
      const amount = c.kind === 'workouts' ? dayAmount(c, data, key) : isHit(key) ? 1 : 0;
      if (amount > 0) hitDays.push(key);
      const before = counted;
      counted += amount;
      if (before < c.perWeek && counted >= c.perWeek) {
        weeksDone++;
        if (weeksDone === c.length && !finishedOn) finishedOn = key;
      }
      if (key === today) weekCount = counted;
      if (finishedOn) break;
    }
    const todayAmount = notYet ? 0 : dayAmount(c, data, today);
    const todayGoal = c.kind === 'workouts' ? 1 : dayGoal(c, data);
    return {
      done: Math.min(weeksDone, c.length),
      need: c.length,
      finished: !!finishedOn,
      finishedOn,
      today: todayAmount,
      todayGoal,
      todayHit: todayAmount >= todayGoal,
      weekCount,
      week: notYet ? 1 : Math.floor((span - 1) / 7) + 1,
      hitDays,
      notYet,
    };
  }

  let finishedOn: string | undefined;
  for (let i = 0; i < span; i++) {
    const key = addDays(c.start, i);
    if (isHit(key)) {
      hitDays.push(key);
      if (hitDays.length === c.length) {
        finishedOn = key;
        break;
      }
    }
  }
  const todayAmount = notYet ? 0 : dayAmount(c, data, today);
  const hitToday = hitDays.includes(today);
  const todayGoal = c.ramp ? rampTarget(c, hitDays.length - (hitToday ? 1 : 0)) : dayGoal(c, data);
  return {
    done: Math.min(hitDays.length, c.length),
    need: c.length,
    finished: !!finishedOn,
    finishedOn,
    today: todayAmount,
    todayGoal,
    todayHit: c.ramp ? hitToday : todayAmount >= todayGoal,
    hitDays,
    notYet,
  };
}

// ---------- Ready-made challenges ----------
export type PresetId = 'plank30' | 'steps10k' | 'pushups100' | 'squats50' | 'workouts3' | 'protein7' | 'water14' | 'stepGoal21';

export interface Preset {
  id: PresetId;
  kind: ChallengeKind;
  length: number;
  perWeek?: number;
  target?: number | 'water' | 'steps';
  exerciseId?: string;
  ramp?: [number, number];
  icon: 'fire' | 'steps' | 'workout' | 'water' | 'food' | 'bolt' | 'calendar';
}

export const PRESETS: Preset[] = [
  { id: 'plank30', kind: 'tick', length: 30, ramp: [30, 180], icon: 'bolt' },
  { id: 'steps10k', kind: 'steps', length: 4, perWeek: 5, target: 10000, icon: 'steps' },
  { id: 'pushups100', kind: 'reps', length: 14, target: 100, exerciseId: 'ex-push-up', icon: 'workout' },
  { id: 'squats50', kind: 'reps', length: 21, target: 50, exerciseId: 'ex-bodyweight-squat', icon: 'workout' },
  { id: 'workouts3', kind: 'workouts', length: 4, perWeek: 3, icon: 'calendar' },
  { id: 'protein7', kind: 'protein', length: 7, icon: 'food' },
  { id: 'water14', kind: 'water', length: 14, target: 'water', icon: 'water' },
  { id: 'stepGoal21', kind: 'steps', length: 21, target: 'steps', icon: 'steps' },
];

export function fromPreset(p: Preset, settings: Pick<Data['settings'], 'waterGoalMl' | 'stepGoal'>, name: string, start: string): Omit<Challenge, 'id' | 'updatedAt'> {
  const target = p.target === 'water' ? settings.waterGoalMl : p.target === 'steps' ? settings.stepGoal : p.target;
  return {
    name,
    kind: p.kind,
    start,
    length: p.length,
    ...(p.perWeek ? { perWeek: p.perWeek } : {}),
    ...(target ? { target } : {}),
    ...(p.exerciseId ? { exerciseId: p.exerciseId } : {}),
    ...(p.ramp ? { ramp: p.ramp } : {}),
    preset: p.id,
    remindAt: null,
  };
}

/** Challenges still going (not finished, not stopped), and the finished ones newest first. */
export function splitChallenges(list: Challenge[], data: Data, now = Date.now()) {
  const going: { c: Challenge; s: ChallengeStatus }[] = [];
  const finished: { c: Challenge; s: ChallengeStatus }[] = [];
  for (const c of list) {
    const s = challengeStatus(c, data, now);
    if (s.finished) finished.push({ c, s });
    else if (!c.stoppedAt) going.push({ c, s });
  }
  finished.sort((a, b) => (b.s.finishedOn ?? '').localeCompare(a.s.finishedOn ?? ''));
  return { going, finished };
}
