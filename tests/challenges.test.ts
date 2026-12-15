// Challenges, record goals, the muscle map and the weekly recap.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, challengeStatus, fromPreset, PRESETS, rampTarget, splitChallenges } from '@/challenges/challenges';
import { goalStatus, myRecords, newRecordsBetween } from '@/challenges/records';
import { dayKey, keyToMs } from '@/lib/util';
import { EXERCISE_MUSCLES, missedMuscles, muscleLevel, setsByMuscle } from '@/progress/muscles';
import { change, weekNumbers, weekStartBack } from '@/progress/recap';
import { BUILT_IN_EXERCISES } from '@/store/library';
import type { AppData, Challenge, DayLog, Workout, WorkoutSet } from '@/store/types';
import { allKeys, applyKey, readKey } from '@/sync/keys';

const TODAY = '2026-12-15'; // a Tuesday
const NOW = keyToMs(TODAY) + 15 * 3600000;
const settings = { proteinGoal: 150, waterGoalMl: 2000, stepGoal: 8000, calorieGoal: 2000 } as AppData['settings'];
const day = (p: Partial<DayLog> = {}): DayLog => ({ waterMl: 0, steps: 0, food: [], ...p });
const set = (p: Partial<WorkoutSet>): WorkoutSet => ({ done: true, ...p });
const workout = (key: string, entries: [string, WorkoutSet[]][], hour = 9): Workout => {
  const start = keyToMs(key) + hour * 3600000;
  return { id: key + hour, name: 'W', start, end: start + 3600000, entries: entries.map(([exerciseId, sets], i) => ({ id: String(i), exerciseId, sets })), updatedAt: 0 };
};
const data = (p: Partial<AppData> = {}) => ({ workouts: [], days: {}, settings, customExercises: [], challenges: [], ...p }) as Pick<AppData, 'workouts' | 'days' | 'settings' | 'customExercises' | 'challenges'>;
const ch = (p: Partial<Challenge>): Challenge => ({ id: 'c', name: 'C', kind: 'tick', start: addDays(TODAY, -5), length: 3, updatedAt: 0, ...p });

test('Every built-in exercise knows its muscles', () => {
  for (const e of BUILT_IN_EXERCISES) assert.ok(EXERCISE_MUSCLES[e.id], `${e.name} (${e.id}) has no muscles`);
  for (const id of Object.keys(EXERCISE_MUSCLES)) assert.ok(BUILT_IN_EXERCISES.some(e => e.id === id), `${id} is not an exercise`);
});

test('Muscle map counts finished sets: whole sets for the main muscles, half for helpers', () => {
  const find = (id: string) => BUILT_IN_EXERCISES.find(e => e.id === id) ?? { id, group: 'legs' as const };
  const ws = [workout(TODAY, [['ex-bench-press', [set({ weight: 60, reps: 8 }), set({ weight: 60, reps: 8 }), { done: false, weight: 60, reps: 8 }]], ['my-own-leg-thing', [set({ reps: 10 })]]])];
  const s = setsByMuscle(ws, find, keyToMs(addDays(TODAY, -6)), NOW + 1);
  assert.equal(s.chest, 2);
  assert.equal(s.triceps, 1);
  assert.equal(s.quads, 1, 'your own leg exercise counts for the legs');
  assert.equal(s.hamstrings, 0.5);
  assert.ok(missedMuscles(s).includes('calves'));
  assert.deepEqual(missedMuscles(setsByMuscle([], find, 0, NOW)), [], 'nothing trained = no nagging');
  assert.equal(muscleLevel(0, 7), 0);
  assert.equal(muscleLevel(3, 7), 1);
  assert.equal(muscleLevel(8, 7), 2);
  assert.equal(muscleLevel(14, 7), 3);
  assert.equal(muscleLevel(14, 30), 1, 'over 30 days, 14 sets is only a little');
});

test('30-day plank: tick each day, the time grows from 30 s to 3 min', () => {
  const c = ch({ kind: 'tick', length: 30, ramp: [30, 180], start: addDays(TODAY, -11), log: {} });
  for (let i = 0; i < 11; i++) c.log![addDays(c.start, i)] = 1;
  const s = challengeStatus(c, data(), NOW);
  assert.equal(s.done, 11);
  assert.equal(s.todayHit, false);
  assert.equal(s.todayGoal, rampTarget(c, 11));
  assert.equal(rampTarget(c, 0), 30);
  assert.equal(rampTarget(c, 29), 180);
  assert.equal(rampTarget(c, 11) % 5, 0);
  c.log![TODAY] = 1;
  const s2 = challengeStatus(c, data(), NOW);
  assert.equal(s2.done, 12);
  assert.equal(s2.todayHit, true);
  assert.equal(s2.todayGoal, rampTarget(c, 11), "today's time stays the same after ticking");
});

test('Push-ups: reps from workouts and reps added by hand both count, and it finishes on the right day', () => {
  const c = ch({ kind: 'reps', exerciseId: 'ex-push-up', target: 100, length: 2, start: addDays(TODAY, -2), log: { [addDays(TODAY, -2)]: 60, [TODAY]: 100 } });
  const ws = [workout(addDays(TODAY, -2), [['ex-push-up', [set({ reps: 20 }), set({ reps: 20 })]]]), workout(addDays(TODAY, -1), [['ex-push-up', [set({ reps: 30 })]]])];
  const s = challengeStatus(c, data({ workouts: ws }), NOW);
  assert.equal(s.done, 2, '60 + 40 on day 1, 30 on day 2 (not enough), 100 today');
  assert.ok(s.finished);
  assert.equal(s.finishedOn, TODAY);
  const { going, finished } = splitChallenges([c, ch({ id: 'x', stoppedAt: NOW })], data({ workouts: ws }), NOW);
  assert.equal(finished.length, 1);
  assert.equal(going.length, 0, 'stopped challenges are not shown as going');
});

test('Weekly challenges: 10,000 steps on 5 days a week, and 3 workouts a week', () => {
  const start = addDays(TODAY, -8); // week 1 = days 0–6, week 2 = days 7–13
  const days: Record<string, DayLog> = {};
  for (let i = 0; i < 5; i++) days[addDays(start, i)] = day({ steps: 11000 });
  days[addDays(start, 7)] = day({ steps: 12000 });
  days[TODAY] = day({ steps: 4000 });
  const c = ch({ kind: 'steps', target: 10000, perWeek: 5, length: 4, start });
  const s = challengeStatus(c, data({ days }), NOW);
  assert.equal(s.done, 1);
  assert.equal(s.week, 2);
  assert.equal(s.weekCount, 1);
  assert.equal(s.today, 4000);
  assert.equal(s.todayHit, false);

  const ws = [0, 2, 4].map(i => workout(addDays(start, i), []));
  const w = challengeStatus(ch({ kind: 'workouts', perWeek: 3, length: 1, start }), data({ workouts: ws }), NOW);
  assert.ok(w.finished);
  assert.equal(w.finishedOn, addDays(start, 4));
});

test('Protein and water challenges use your goals; ready-made ones fill in your own numbers', () => {
  const days = { [TODAY]: day({ food: [{ id: 'f', name: 'x', kcal: 500, protein: 160, time: 0, meal: 'lunch' }], waterMl: 2100 }) } as Record<string, DayLog>;
  assert.ok(challengeStatus(ch({ kind: 'protein', start: TODAY }), data({ days }), NOW).todayHit);
  const water = fromPreset(PRESETS.find(p => p.id === 'water14')!, settings, 'Water', TODAY);
  assert.equal(water.target, 2000);
  assert.ok(challengeStatus({ ...water, id: 'w', updatedAt: 0 }, data({ days }), NOW).todayHit);
  const later = challengeStatus(ch({ start: addDays(TODAY, 1) }), data(), NOW);
  assert.ok(later.notYet);
  assert.equal(later.done, 0);
  for (const p of PRESETS) {
    const c = fromPreset(p, settings, p.id, TODAY);
    if (c.exerciseId) assert.ok(BUILT_IN_EXERCISES.some(e => e.id === c.exerciseId), `${p.id} uses a real exercise`);
  }
});

test('Record goals: weight × reps, reps, time and running', () => {
  const ws = [
    workout('2026-12-01', [['ex-bench-press', [set({ weight: 85, reps: 5 }), set({ weight: 95, reps: 2 })]], ['ex-running', [set({ distance: 5, seconds: 1660 })]]]),
    workout('2026-12-09', [['ex-pull-up', [set({ reps: 20 })]]]),
  ];
  const g = (p: object) => ({ id: 'g', exerciseId: 'ex-bench-press', createdAt: 0, updatedAt: 0, ...p });
  const bench = goalStatus(g({ weight: 100, reps: 5 }), 'weight', ws);
  assert.equal(bench.done, false);
  assert.equal(bench.progress, 0.85, '95 kg × 2 does not count for a 5-rep goal');
  assert.equal(bench.best?.weight, 85);
  const pull = goalStatus(g({ exerciseId: 'ex-pull-up', reps: 20 }), 'bodyweight', ws);
  assert.ok(pull.done);
  assert.equal(pull.doneOn, '2026-12-09');
  const run = goalStatus(g({ exerciseId: 'ex-running', distance: 5, seconds: 1500 }), 'cardio', ws);
  assert.equal(run.done, false);
  assert.ok(run.progress > 0.89 && run.progress < 0.91, '25:00 out of 27:40');
  assert.ok(goalStatus(g({ exerciseId: 'ex-running', distance: 5, seconds: 1700 }), 'cardio', ws).done);
});

test('Records: newest first, NEW only when you beat an older best this week', () => {
  const kindOf = (id: string) => BUILT_IN_EXERCISES.find(e => e.id === id)!.kind;
  const ws = [
    workout('2026-11-20', [['ex-squat', [set({ weight: 90, reps: 5 })]]]),
    workout('2026-12-12', [['ex-squat', [set({ weight: 100, reps: 5 })]], ['ex-deadlift', [set({ weight: 120, reps: 3 })]]]),
  ];
  const r = myRecords(ws, kindOf, NOW);
  assert.equal(r[0].best.date, ws[1].end);
  assert.equal(r.find(x => x.exerciseId === 'ex-squat')!.fresh, true);
  assert.equal(r.find(x => x.exerciseId === 'ex-deadlift')!.fresh, false, 'the first time is not a new record');
  assert.equal(newRecordsBetween(ws, kindOf, weekStartBack(NOW, 1), weekStartBack(NOW, 0)).length, 1);
});

test('Your week: workouts, kg, steps, food days and records, compared with the week before', () => {
  const kindOf = (id: string) => BUILT_IN_EXERCISES.find(e => e.id === id)!.kind;
  const mon = dayKey(weekStartBack(NOW, 0));
  assert.equal(mon, '2026-12-14');
  const days: Record<string, DayLog> = {
    [mon]: day({ steps: 9000, food: [{ id: 'a', name: 'x', kcal: 1950, time: 0, meal: 'lunch' }] }),
    [TODAY]: day({ steps: 7000, food: [{ id: 'b', name: 'x', kcal: 2500, time: 0, meal: 'lunch' }] }),
  };
  const ws = [workout(mon, [['ex-squat', [set({ weight: 100, reps: 5 })]]]), workout('2026-12-10', [['ex-squat', [set({ weight: 90, reps: 5 })]]])];
  const w = weekNumbers(data({ days, workouts: ws }), weekStartBack(NOW, 0), kindOf, NOW);
  assert.equal(w.workouts, 1);
  assert.equal(w.kg, 500);
  assert.equal(w.steps, 8000);
  assert.equal(w.foodDays, 1, '2,500 is more than 10% over a 2,000 goal');
  assert.equal(w.daysSoFar, 2);
  assert.equal(w.records.length, 1);
  assert.equal(w.bestStepDay?.steps, 9000);
  const lastWeekSoFar = weekNumbers(data({ days, workouts: ws }), weekStartBack(NOW, 1), kindOf, NOW, w.daysSoFar);
  assert.equal(lastWeekSoFar.workouts, 0, 'this week so far is compared with the same 2 days last week (the workout was on Thursday)');
  assert.equal(weekNumbers(data({ days, workouts: ws }), weekStartBack(NOW, 1), kindOf, NOW).workouts, 1);
  assert.deepEqual(change(4, 3), { text: '+1', up: true });
  assert.deepEqual(change(9000, 5365, false, n => n.toLocaleString('en-US')), { text: '+3,635', up: true });
  assert.deepEqual(change(12450, 11520, true), { text: '+8%', up: true });
  assert.deepEqual(change(5, 5), { text: 'same', up: null });
});

test('Challenges, record goals, hand records and measurements sync', () => {
  const d = {
    challenges: [ch({ id: 'c1' })],
    recordGoals: [{ id: 'g1', exerciseId: 'ex-squat', weight: 120, reps: 5, createdAt: 1, updatedAt: 1 }],
    handRecords: [{ id: 'h1', what: '5 km run', result: '27:40', date: '2026-11-29', updatedAt: 1 }],
    measures: { [TODAY]: { waist: 86 } },
    customExercises: [], plans: [], workouts: [], days: {}, bodyWeight: [], myFoods: [], myMeals: [], mealPlan: null, profile: null,
  } as unknown as AppData;
  const keys = allKeys(d);
  for (const k of ['challenge:c1', 'rgoal:g1', 'hrec:h1', 'measure:' + TODAY]) assert.ok(keys.includes(k), k);
  const other = { customExercises: [], plans: [], workouts: [], days: {}, bodyWeight: [], myFoods: [], myMeals: [] } as unknown as AppData;
  for (const k of keys) applyKey(other, k, readKey(d, k));
  assert.deepEqual(other.challenges, d.challenges);
  assert.deepEqual(other.recordGoals, d.recordGoals);
  assert.deepEqual(other.handRecords, d.handRecords);
  assert.deepEqual(other.measures, d.measures);
  applyKey(other, 'measure:' + TODAY, undefined);
  assert.deepEqual(other.measures, {});
});
