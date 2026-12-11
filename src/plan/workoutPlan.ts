// Makes a weekly workout plan from the Plans questions (where you train, what you have, which days,
// how long, how often you train now) and the goal from the welcome questions.
// The goal decides the mix, so the plan is never random:
//  - lose weight: strength every time plus extra cardio (more cardio than strength overall),
//  - build muscle: mostly strength, split into full-body or upper/lower days,
//  - get fitter / stay healthy: a balanced mix.
// Everything is plain rules on the phone; nothing is sent anywhere.
import { deviceLocale } from '@/i18n';
import { exerciseIdFromName } from '@/store/library';
import type { Goal, HomeKit, Plan, PlanDay, PlanItem, TrainLevel, WorkoutAnswers } from '@/store/types';

/** Words the plan needs, already translated (so this file stays free of React). */
export interface PlanWords {
  planName: string;
  strengthPlus: (cardio: string) => string; // "Strength + walk"
  cardioDay: string;
  fullBody: (letter: string) => string; // "Full body A"
  upper: string;
  lower: string;
  cardioWord: (exerciseName: string) => string; // "Walking" -> "walk"
}

type Has = (what: Need) => boolean;
type Need = 'gym' | 'dumbbell' | 'bench' | 'band' | 'kettlebell' | 'bar' | 'rope' | 'cardioMachine' | 'outside';
type Option = { name: string; needs?: Need[]; level?: TrainLevel[] };

// Each slot lists exercises from most to least preferred; the first one the person can do is used.
// Days that use the same slot pick different options (A, B, C) when there are several.
const SLOTS: Record<string, Option[]> = {
  legs: [
    { name: 'Leg press', needs: ['gym'], level: ['new'] },
    { name: 'Squat', needs: ['gym'], level: ['some', 'often'] },
    { name: 'Goblet squat', needs: ['dumbbell'] },
    { name: 'Leg press', needs: ['gym'] },
    { name: 'Bodyweight squat' },
  ],
  push: [
    { name: 'Chest press machine', needs: ['gym'], level: ['new'] },
    { name: 'Bench press', needs: ['gym'], level: ['some', 'often'] },
    { name: 'Dumbbell bench press', needs: ['dumbbell', 'bench'] },
    { name: 'Incline push-up', level: ['new'] },
    { name: 'Push-up' },
  ],
  pull: [
    { name: 'Lat pulldown', needs: ['gym'] },
    { name: 'Seated cable row', needs: ['gym'] },
    { name: 'Pull-up', needs: ['bar'], level: ['some', 'often'] },
    { name: 'Dumbbell row', needs: ['dumbbell'] },
    { name: 'Resistance band row', needs: ['band'] },
    { name: 'Back extension' },
  ],
  hinge: [
    { name: 'Romanian deadlift', needs: ['gym'], level: ['some', 'often'] },
    { name: 'Hip thrust', needs: ['gym'] },
    { name: 'Kettlebell swing', needs: ['kettlebell'], level: ['some', 'often'] },
    { name: 'Glute bridge' },
  ],
  shoulders: [
    { name: 'Dumbbell shoulder press', needs: ['dumbbell'] },
    { name: 'Overhead press', needs: ['gym'], level: ['often'] },
    { name: 'Lateral raise', needs: ['dumbbell'] },
    { name: 'Pike push-up', level: ['some', 'often'] },
    { name: 'Incline push-up' },
  ],
  lunge: [
    { name: 'Lunge', needs: ['dumbbell'] },
    { name: 'Walking lunge' },
  ],
  arms: [
    { name: 'Bicep curl', needs: ['dumbbell'] },
    { name: 'Tricep pushdown', needs: ['gym'] },
    { name: 'Bench dip' },
  ],
  core: [{ name: 'Plank' }, { name: 'Bicycle crunch' }, { name: 'Side plank' }],
};

const FULL = ['legs', 'push', 'pull', 'core', 'hinge', 'shoulders', 'arms'];
const UPPER = ['push', 'pull', 'shoulders', 'arms', 'core'];
const LOWER = ['legs', 'hinge', 'lunge', 'core'];
const TIME_EXERCISES = new Set(['Plank', 'Side plank']);
const BODYWEIGHT_EXERCISES = new Set(['Bodyweight squat', 'Incline push-up', 'Push-up', 'Pull-up', 'Back extension', 'Glute bridge', 'Pike push-up', 'Walking lunge', 'Bench dip', 'Bicycle crunch', 'Resistance band row']);

type DayKind = 'mix' | 'cardio' | 'strength' | 'upper' | 'lower';

/** Which kind of day each training day is, in week order. */
function dayKinds(goal: Goal, n: number): DayKind[] {
  const out: DayKind[] = [];
  for (let i = 0; i < n; i++) {
    if (goal === 'lose') out.push(n <= 2 || i % 2 === 0 ? 'mix' : 'cardio');
    else if (goal === 'muscle') out.push(n >= 4 ? (i % 2 === 0 ? 'upper' : 'lower') : 'strength');
    else if (n <= 1) out.push('mix');
    else if (n === 4) out.push(i % 2 === 0 ? 'strength' : 'cardio');
    else out.push(i % 2 === 0 ? 'mix' : 'cardio');
  }
  return out;
}

function makeHas(a: WorkoutAnswers): Has {
  const gym = a.where.includes('gym');
  const home = a.where.includes('home');
  const kit = (k: HomeKit) => home && a.kit.includes(k);
  return need => {
    switch (need) {
      case 'gym': return gym;
      case 'dumbbell': return gym || kit('dumbbells');
      case 'bench': return gym || kit('bench');
      case 'band': return kit('bands');
      case 'kettlebell': return gym || kit('kettlebell');
      case 'bar': return gym || kit('pullup');
      case 'rope': return kit('rope');
      case 'cardioMachine': return gym || kit('cardio');
      case 'outside': return a.where.includes('outside');
    }
  };
}

function choices(slot: string, has: Has, level: TrainLevel) {
  const seen = new Set<string>();
  return SLOTS[slot].filter(o => {
    const ok = (o.needs ?? []).every(has) && (!o.level || o.level.includes(level));
    if (!ok || seen.has(o.name)) return false;
    seen.add(o.name);
    return true;
  });
}

/** Cardio choices, in the order days take turns with them. */
function cardioOptions(has: Has, level: TrainLevel): string[] {
  const list: string[] = [];
  if (has('cardioMachine')) list.push('Treadmill', 'Stationary bike');
  if (has('gym')) list.push('Rowing machine', 'Elliptical');
  if (has('outside')) list.push(level === 'new' ? 'Walking' : 'Running', 'Walking');
  if (has('rope') && level !== 'new') list.push('Jump rope');
  if (!list.length) list.push('Walking'); // anyone can go for a brisk walk
  return list;
}

function setsReps(level: TrainLevel, goal: Goal, name: string): [number, number] {
  if (TIME_EXERCISES.has(name)) return [3, level === 'new' ? 20 : level === 'some' ? 30 : 45];
  const sets = level === 'often' ? 4 : 3;
  if (BODYWEIGHT_EXERCISES.has(name)) return [sets, level === 'new' ? 8 : level === 'some' ? 12 : 15];
  if (goal === 'muscle') return [sets, level === 'new' ? 10 : 8];
  return [sets, level === 'new' ? 12 : 10];
}

export interface MadeWorkoutPlan {
  plan: Omit<Plan, 'id' | 'updatedAt'>;
  cardioPct: number;
}

export function buildWorkoutPlan(a: WorkoutAnswers, goal: Goal, words: PlanWords, makeId: () => string): MadeWorkoutPlan {
  const has = makeHas(a);
  const weekdays = [...a.weekdays].sort((x, y) => x - y);
  const kinds = dayKinds(goal, weekdays.length);
  const cardio = cardioOptions(has, a.level);
  const minutes = a.minutes;
  // How many strength exercises fit: about 8 minutes each including rest.
  const strengthCount = (mins: number) => Math.max(2, Math.min(7, Math.round(mins / 8)));

  let strengthSeen = 0;
  let cardioSeen = 0;
  let cardioMinutes = 0;
  const days: PlanDay[] = [];
  const schedule: (string | null)[] = Array(7).fill(null);

  weekdays.forEach((wd, i) => {
    const kind = kinds[i];
    const items: PlanItem[] = [];
    const add = (name: string) => {
      const [sets, reps] = setsReps(a.level, goal, name);
      items.push({ exerciseId: exerciseIdFromName(name), sets, reps });
    };
    const strength = (slots: string[], count: number, turn: number) => {
      for (const slot of slots.slice(0, count)) {
        const opts = choices(slot, has, a.level);
        if (opts.length) add(opts[turn % opts.length].name);
      }
    };
    const addCardio = (mins: number) => {
      const name = cardio[cardioSeen++ % cardio.length];
      if (name === 'Jump rope') items.push({ exerciseId: exerciseIdFromName(name), sets: Math.max(3, Math.round(mins / 2)), reps: 60 });
      else items.push({ exerciseId: exerciseIdFromName(name), sets: 1, reps: mins });
      cardioMinutes += mins;
      return name;
    };

    let name: string;
    if (kind === 'cardio') {
      const mins = Math.max(15, minutes - 5);
      addCardio(mins);
      add('Plank');
      name = words.cardioDay;
    } else if (kind === 'mix') {
      const cardioMins = minutes >= 45 ? 15 : 10;
      strength(FULL, strengthCount(minutes - cardioMins), strengthSeen++);
      const c = addCardio(cardioMins);
      name = words.strengthPlus(words.cardioWord(c));
    } else if (kind === 'upper' || kind === 'lower') {
      strength(kind === 'upper' ? UPPER : LOWER, strengthCount(minutes), Math.floor(strengthSeen++ / 2));
      name = kind === 'upper' ? words.upper : words.lower;
    } else {
      const turn = strengthSeen++;
      strength(FULL, strengthCount(minutes), turn);
      name = words.fullBody('ABCDEFG'[turn]);
    }
    const id = makeId();
    days.push({ id, name, items });
    schedule[wd] = id;
  });

  const total = minutes * weekdays.length || 1;
  const cardioPct = Math.min(100, Math.round((cardioMinutes / total) * 100 / 5) * 5);
  return { plan: { name: words.planName, days, schedule }, cardioPct };
}

/** Weekday index for a date: 0 = Monday … 6 = Sunday. */
export const weekdayOf = (d: Date | number = new Date()) => (new Date(d).getDay() + 6) % 7;

/** Days picked at first, from the welcome answer "how many days a week". */
export function defaultWeekdays(days?: 'low' | 'mid' | 'high'): number[] {
  if (days === 'low') return [0, 3];
  if (days === 'high') return [0, 1, 3, 4, 5];
  return [0, 2, 4];
}

/** Weekday name for 0 = Monday … 6 = Sunday, in the phone's language. */
export function weekdayName(i: number, style: 'short' | 'long' = 'short') {
  return new Date(2024, 0, 1 + i).toLocaleDateString(deviceLocale(), { weekday: style }); // 1 Jan 2024 was a Monday
}
