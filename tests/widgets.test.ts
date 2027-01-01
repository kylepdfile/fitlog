// The numbers the home screen widgets show.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { keyToMs } from '@/lib/util';
import type { AppData, DayLog, Plan, PlanMeal, Workout } from '@/store/types';
import { widgetNumbers } from '@/widgets/data';

const TODAY = '2026-12-15'; // a Tuesday (weekday 1, counting Monday as 0)
const NOW = keyToMs(TODAY) + 15 * 3600000;
const settings = { proteinGoal: 150, waterGoalMl: 2500, stepGoal: 10000, calorieGoal: 2140, glassMl: 250 } as AppData['settings'];
const day = (p: Partial<DayLog> = {}): DayLog => ({ waterMl: 0, steps: 0, food: [], ...p });
const plan = (schedule?: (string | null)[]): Plan =>
  ({
    id: 'p',
    name: 'My plan',
    days: [
      { id: 'push', name: 'Push day', items: [{ exerciseId: 'ex-bench-press', sets: 3, reps: 8 }, { exerciseId: 'ex-push-up', sets: 3, reps: 12 }] },
      { id: 'legs', name: 'Legs', items: [{ exerciseId: 'ex-bodyweight-squat', sets: 3, reps: 15 }] },
    ],
    schedule,
  }) as unknown as Plan;
const data = (p: Partial<AppData> = {}) =>
  ({ workouts: [], days: {}, settings, plans: [], currentPlan: null, active: null, mealPlan: null, ...p }) as unknown as AppData;

test('Today widget: steps, food and water for today only', () => {
  const food = [{ id: 'a', name: 'Oats', kcal: 380.4, meal: 'breakfast' }, { id: 'b', name: 'Wrap', kcal: 540, meal: 'lunch' }] as DayLog['food'];
  const n = widgetNumbers(data({ days: { [TODAY]: day({ steps: 6240, waterMl: 1250, food }), '2026-12-14': day({ steps: 99999 }) } }), NOW);
  assert.equal(n.steps, 6240);
  assert.equal(n.kcal, 920);
  assert.equal(n.waterMl, 1250);
  assert.equal(n.stepGoal, 10000);
  assert.equal(n.kcalGoal, 2140);
  assert.equal(n.glassMl, 250);
});

test('A brand-new day starts at zero', () => {
  const n = widgetNumbers(data(), NOW);
  assert.deepEqual([n.steps, n.kcal, n.waterMl, n.streak], [0, 0, 0, 0]);
  assert.equal(n.workout.kind, 'none');
  assert.equal(n.nextMeal, null);
});

test('Workout widget: the plan day for today, or done once a workout was logged today', () => {
  const d = data({ plans: [plan()], currentPlan: { planId: 'p', dayIndex: 1 } as AppData['currentPlan'] });
  const todo = widgetNumbers(d, NOW).workout;
  assert.equal(todo.kind, 'todo');
  if (todo.kind === 'todo') assert.deepEqual([todo.name, todo.exercises, todo.planId, todo.dayId], ['Legs', 1, 'p', 'legs']);

  const w: Workout = { id: 'w', name: 'Legs', start: NOW - 3600000, end: NOW - 3600000 + 52 * 60000, entries: [], updatedAt: 0 };
  const done = widgetNumbers({ ...d, workouts: [w] }, NOW).workout;
  assert.deepEqual(done, { kind: 'done', name: 'Legs', minutes: 52 });
  assert.equal(widgetNumbers({ ...d, workouts: [w] }, NOW).streak, 1);
});

test('Workout widget: a weekly schedule shows a rest day with the next workout', () => {
  // Monday push, Tuesday rest, Wednesday rest, Thursday legs.
  const d = data({ plans: [plan(['push', null, null, 'legs', null, null, null])], currentPlan: { planId: 'p', dayIndex: 0 } as AppData['currentPlan'] });
  assert.deepEqual(widgetNumbers(d, NOW).workout, { kind: 'rest', next: { name: 'Legs', weekday: 3 } });
  const monday = keyToMs('2026-12-14') + 9 * 3600000;
  assert.equal(widgetNumbers(d, monday).workout.kind, 'todo');
});

test('Workout widget: a workout in progress shows Continue, one you opened but did not start shows Start', () => {
  const d = data({ active: { name: 'Push day', start: NOW, entries: [] } as unknown as AppData['active'] });
  assert.deepEqual(widgetNumbers(d, NOW).workout, { kind: 'active', name: 'Push day' });
  // Opened, but "Start workout" wasn't tapped yet: the app says "not started yet", so the widget must too.
  const opened = data({ active: { name: 'Push day', start: NOW, started: false, entries: [{}, {}] } as unknown as AppData['active'] });
  assert.deepEqual(widgetNumbers(opened, NOW).workout, { kind: 'ready', name: 'Push day', exercises: 2 });
  const going = data({ active: { name: 'Push day', start: NOW, started: true, entries: [{}] } as unknown as AppData['active'] });
  assert.equal(widgetNumbers(going, NOW).workout.kind, 'active');
});

test('Next meal widget: the first planned meal not eaten yet, then "all eaten"', () => {
  const meal = (slot: PlanMeal['slot'], idea: string, kcal: number) => ({ slot, idea, kcal, protein: 30, items: [] }) as unknown as PlanMeal;
  const meals = [meal('breakfast', 'oats', 450), meal('lunch', 'wrap', 540), meal('dinner', 'stew', 700)];
  const mealPlan = { kcal: 2140, days: [[], meals, [], [], [], [], []] } as unknown as AppData['mealPlan'];
  const eaten = (i: number) => ({ id: String(i), name: 'x', kcal: 1, meal: 'lunch', planMeal: `${TODAY}#${i}` }) as DayLog['food'][number];
  assert.deepEqual(widgetNumbers(data({ mealPlan }), NOW).nextMeal, { slot: 'breakfast', idea: 'oats', kcal: 450 });
  assert.deepEqual(widgetNumbers(data({ mealPlan, days: { [TODAY]: day({ food: [eaten(0)] }) } }), NOW).nextMeal, { slot: 'lunch', idea: 'wrap', kcal: 540 });
  assert.equal(widgetNumbers(data({ mealPlan, days: { [TODAY]: day({ food: [eaten(0), eaten(1), eaten(2)] }) } }), NOW).nextMeal, 'done');
});
