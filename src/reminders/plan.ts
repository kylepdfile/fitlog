// Works out which reminders to show over the next few days, and what each one says.
// Today's reminders are smart: they are skipped when you've already done the thing
// (drunk enough water, logged that meal, trained, or walked enough).
import { addDays, challengeStatus } from '@/challenges/challenges';
import i18n from '@/i18n';
import { dayKey, fmtInt } from '@/lib/util';
import type { AppData } from '@/store/types';
import { dayLog } from '@/store/useApp';

import { MEALS, type Coach, type Reminders } from './useReminders';

export type Planned = { id: string; at: number; title: string; body: string; url: string };
export type MsgKind = 'water' | 'meal' | 'workout' | 'steps' | 'test';
type Msg = { title: string; body: string };

/** How many days ahead to plan. The app plans again every time it is opened. */
const DAYS_AHEAD = 7;
/** A water reminder this close to another reminder is dropped, so the phone doesn't buzz twice. */
const WATER_GAP_MS = 20 * 60 * 1000;

/** Small stable number from a text, so the same day always gets the same message. */
function hash(s: string) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

const fill = (s: string, vars: Record<string, string>) => s.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? '');

export function messages(coach: Coach, kind: MsgKind): Msg[] {
  const list = i18n.t(`reminders.msgs.${coach}.${kind}` as 'reminders.msgs.friendly.water', { returnObjects: true }) as unknown;
  return Array.isArray(list) ? (list as Msg[]) : [];
}

/** Picks one of the coach's messages (a different one each day) and fills in names and numbers. */
export function pickMessage(coach: Coach, kind: MsgKind, seed: string, vars: Record<string, string> = {}): Msg {
  const list = messages(coach, kind);
  const m = list[hash(seed) % Math.max(1, list.length)] ?? { title: 'MultiStride', body: '' };
  return { title: fill(m.title, vars), body: fill(m.body, vars) };
}

type AppPart = Pick<AppData, 'days' | 'workouts' | 'active' | 'settings'> & Partial<Pick<AppData, 'challenges' | 'customExercises'>>;

/** Challenges that have a daily reminder and are still going. */
export const remindedChallenges = (app: Partial<Pick<AppData, 'challenges'>>) => (app.challenges ?? []).filter(c => c.remindAt != null && !c.stoppedAt);

export function planReminders(r: Reminders, app: AppPart, now = Date.now()): Planned[] {
  const out: Planned[] = [];
  const today = dayKey(now);
  const log = dayLog(app.days, today);
  const { waterGoalMl, stepGoal } = app.settings;
  const trainedToday = !!app.active || app.workouts.some(w => dayKey(w.start) === today);

  for (let d = 0; d < DAYS_AHEAD; d++) {
    const base = new Date(now);
    base.setHours(0, 0, 0, 0);
    base.setDate(base.getDate() + d);
    const key = dayKey(base);
    const isToday = d === 0;
    const atMin = (min: number) => {
      const x = new Date(base);
      x.setHours(Math.floor(min / 60), min % 60, 0, 0);
      return x.getTime();
    };
    const add = (kind: MsgKind, slot: string, min: number, url: string, vars: Record<string, string> = {}) => {
      const at = atMin(min);
      if (at <= now + 30_000) return; // already past
      out.push({ id: `fitlog-${key}-${slot}`, at, url, ...pickMessage(r.coach, kind, `${key}-${slot}`, vars) });
    };

    for (const meal of MEALS) {
      const m = r.meals[meal];
      if (!m.on || (isToday && log.food.some(f => f.meal === meal))) continue;
      const name = i18n.t(`reminders.mealNames.${meal}`);
      add('meal', meal, m.at, `/food/search?meal=${meal}`, { meal: name, Meal: name.charAt(0).toUpperCase() + name.slice(1) });
    }
    if (r.workout.on && r.workout.days.includes(base.getDay()) && !(isToday && trainedToday)) add('workout', 'workout', r.workout.at, '/workout');
    if (r.steps.on && !(isToday && log.steps >= stepGoal)) add('steps', 'steps', r.steps.at, '/', { goal: fmtInt(stepGoal) });

    if (r.water.on && !(isToday && log.waterMl >= waterGoalMl)) {
      const others = out.filter(p => p.id.startsWith(`fitlog-${key}-`)).map(p => p.at);
      const step = Math.max(1, r.water.everyHours) * 60;
      for (let min = r.water.from; min <= r.water.to; min += step) {
        const at = atMin(min);
        if (others.some(o => Math.abs(o - at) < WATER_GAP_MS)) continue;
        add('water', `water-${min}`, min, '/', { goal: fmtInt(waterGoalMl) });
      }
    }
  }
  // Challenge reminders: one a day at the chosen time, skipped today once it's done.
  for (const c of remindedChallenges(app)) {
    const st = challengeStatus(c, { ...app, customExercises: app.customExercises ?? [] }, now);
    if (st.finished) continue;
    for (let d = 0; d < DAYS_AHEAD; d++) {
      const key = addDays(today, d);
      if (key < c.start || (d === 0 && st.todayHit)) continue;
      const base = new Date(now);
      base.setHours(0, 0, 0, 0);
      base.setDate(base.getDate() + d);
      base.setHours(Math.floor(c.remindAt! / 60), c.remindAt! % 60, 0, 0);
      const at = base.getTime();
      if (at <= now + 30_000) continue;
      const n = c.perWeek ? Math.min(c.length, (st.week ?? 1) + Math.floor(d / 7)) : Math.min(c.length, st.done + (st.todayHit ? 0 : 1) + d);
      out.push({
        id: `fitlog-${key}-ch-${c.id}`,
        at,
        url: '/challenges',
        title: i18n.t('challenges.remind.title', { name: c.name }),
        body: i18n.t(c.perWeek ? 'challenges.remind.bodyWeek' : 'challenges.remind.body', { n, total: c.length }),
      });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
