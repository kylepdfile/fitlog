// Checks the plan maker in one go (src/plan/onboarding.ts): answers -> profile, the pace choices
// and their dates, and what answering again keeps. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  defaultWeekdays,
  foodAllowed,
  paceOptions,
  placeFor,
  sameMealAnswers,
  sameWorkoutAnswers,
  trainDaysFor,
  trainingPart,
  withAvoid,
  workoutAnswersOf,
  workoutDraftFrom,
} from '@/plan/onboarding';
import { foodFloor, makePlan } from '@/plan/planMath';
import type { Eating, Goal, MealAnswers, Pace, Profile, Sex, WorkoutAnswers } from '@/store/types';

const NOW = Date.UTC(2026, 11, 22);
const person = (p: Partial<Profile>): Profile => ({
  goal: 'lose', age: 35, heightCm: 175, weightKg: 85, goalKg: 75, sex: 'male', days: 'mid', place: 'gym',
  minutes: 45, eating: 'right', pace: 'steady', createdAt: NOW, ...p,
});

test('days a week: 0-2 low, 3-4 mid, 5+ high', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(trainDaysFor), ['low', 'low', 'low', 'mid', 'mid', 'high', 'high', 'high']);
  // The starting days match their group.
  for (const d of ['low', 'mid', 'high'] as const) assert.equal(trainDaysFor(defaultWeekdays(d).length), d);
});

test('where you train: gym first, then home with or without weights, then outside', () => {
  assert.equal(placeFor(['gym', 'home'], ['none']), 'gym');
  assert.equal(placeFor(['home'], ['dumbbells']), 'homeWeights');
  assert.equal(placeFor(['home', 'outside'], ['bands']), 'homeWeights');
  assert.equal(placeFor(['home'], ['none']), 'homeNone');
  assert.equal(placeFor(['home'], ['rope', 'cardio']), 'homeNone');
  assert.equal(placeFor(['home'], []), 'homeNone');
  assert.equal(placeFor(['outside'], []), 'outside');
});

test('the food maths counts exactly the workouts picked', () => {
  const w: WorkoutAnswers = { where: ['gym'], kit: [], weekdays: [0, 2, 4, 5], minutes: 60, level: 'some' };
  const part = trainingPart(w);
  assert.deepEqual(part, { days: 'mid', workoutDays: 4, minutes: 60, place: 'gym' });
  const plan = makePlan(person(part));
  assert.equal(plan.workoutsPerWeek, 4);
  assert.equal(plan.minutes, 60);
  // More workouts burn more, so the same person may eat more.
  assert.ok(makePlan(person(trainingPart({ ...w, weekdays: [0, 1, 2, 3, 4, 5] }))).kcal >= plan.kcal);
});

test('answering again starts from the last answers (copies, not the saved lists)', () => {
  const made: WorkoutAnswers = { where: ['home'], kit: ['dumbbells'], weekdays: [1, 3], minutes: 30, level: 'new' };
  const d = workoutDraftFrom(person({}), made);
  assert.deepEqual(d, { where: ['home'], kit: ['dumbbells'], weekdays: [1, 3], minutes: 30, level: 'new' });
  d.weekdays.push(5);
  assert.deepEqual(made.weekdays, [1, 3]);
  // No plan yet: a guess from the profile, and no level until it's picked.
  const fresh = workoutDraftFrom(person({ place: 'homeWeights', days: 'high', minutes: 50 }));
  assert.deepEqual(fresh, { where: ['home'], kit: ['dumbbells'], weekdays: [0, 1, 3, 4, 5], minutes: 45 });
  assert.deepEqual(workoutDraftFrom(null), { where: [], kit: [], weekdays: [0, 2, 4], minutes: 45 });
  // Home gear only counts when training at home.
  assert.deepEqual(workoutAnswersOf({ where: ['gym'], kit: ['bands'], weekdays: [0], level: 'often' }).kit, []);
});

test('same answers in any order keep the plans; any change makes new ones', () => {
  const w: WorkoutAnswers = { where: ['gym', 'outside'], kit: [], weekdays: [0, 2, 4], minutes: 45, level: 'some' };
  assert.ok(sameWorkoutAnswers(w, { ...w, where: ['outside', 'gym'], weekdays: [4, 0, 2] }));
  assert.ok(!sameWorkoutAnswers(w, { ...w, weekdays: [0, 2] }));
  assert.ok(!sameWorkoutAnswers(w, { ...w, minutes: 30 }));
  assert.ok(!sameWorkoutAnswers(w, { ...w, level: 'often' }));
  assert.ok(!sameWorkoutAnswers(w, { ...w, where: ['gym'] }));
  const m: MealAnswers = { foods: ['chicken', 'rice', 'eggs'], meals: ['curry'], avoid: [], pattern: 'snacks', region: 'ZA' };
  assert.ok(sameMealAnswers(m, { ...m, foods: ['eggs', 'chicken', 'rice'], region: 'GB' }));
  assert.ok(!sameMealAnswers(m, { ...m, foods: ['chicken', 'rice'] }));
  assert.ok(!sameMealAnswers(m, { ...m, meals: [] }));
  assert.ok(!sameMealAnswers(m, { ...m, avoid: ['halal'] }));
  assert.ok(!sameMealAnswers(m, { ...m, pattern: 'three' }));
});

test("foods you don't eat aren't offered, and are unticked", () => {
  assert.ok(!foodAllowed('chicken', ['vegetarian']));
  assert.ok(!foodAllowed('fish', ['noFish']));
  assert.ok(!foodAllowed('cheese', ['noDairy']));
  assert.ok(foodAllowed('eggs', ['vegetarian'])); // most vegetarians eat eggs
  assert.ok(foodAllowed('beef', ['halal']));
  const m: MealAnswers = { foods: ['chicken', 'beef', 'fish', 'eggs', 'rice', 'cheese'], meals: [], avoid: [], pattern: 'three' };
  assert.deepEqual(withAvoid(m, ['vegetarian']).foods, ['eggs', 'rice', 'cheese']);
  assert.deepEqual(withAvoid(m, ['noFish', 'noDairy']).foods, ['chicken', 'beef', 'eggs', 'rice']);
  assert.deepEqual(withAvoid(m, []).foods, m.foods);
});

test('pace choices: faster means less food and an earlier date; only when the pace changes something', () => {
  const opts = paceOptions(person({}));
  assert.deepEqual(opts.map(o => o.pace), ['easy', 'steady', 'faster']);
  for (let k = 1; k < opts.length; k++) {
    assert.ok(opts[k].kcal < opts[k - 1].kcal);
    assert.ok(opts[k].goalDate! < opts[k - 1].goalDate!);
  }
  // Building muscle: faster means a bit more food.
  const gain = paceOptions(person({ goal: 'muscle', goalKg: 90 }));
  assert.equal(gain.length, 3);
  assert.ok(gain[0].kcal < gain[1].kcal && gain[1].kcal < gain[2].kcal);
  // No choice when the pace changes nothing.
  assert.deepEqual(paceOptions(person({ goal: 'keep', goalKg: undefined })), []);
  assert.deepEqual(paceOptions(person({ goal: 'fit', goalKg: undefined })), []);
  assert.deepEqual(paceOptions(person({ age: 16 })), []); // still growing: food is never cut
  assert.deepEqual(paceOptions(person({ eating: 'less' })), []); // already eats less: always the easy pace
});

test('pace choices for thousands of people: safe, never two the same, and the chosen pace is always shown', () => {
  const GOALS: Goal[] = ['lose', 'muscle', 'fit', 'keep'];
  const SEXES: Sex[] = ['male', 'female', 'unsaid'];
  const EATING: Eating[] = ['less', 'right', 'more', 'unsure'];
  let shown = 0;
  for (const goal of GOALS)
    for (const sex of SEXES)
      for (const age of [16, 20, 35, 55, 75])
        for (const heightCm of [150, 165, 180, 195])
          for (const weightKg of [45, 60, 80, 110, 150])
            for (const delta of [-30, -10, -3, 0, 5, undefined])
              for (const eating of EATING) {
                const goalKg = delta === undefined ? undefined : weightKg + delta;
                const p = person({ goal, sex, age, heightCm, weightKg, goalKg, eating });
                const opts = paceOptions(p);
                if (!opts.length) continue;
                shown++;
                assert.equal(opts[0].pace, 'easy');
                const kcals = opts.map(o => o.kcal);
                assert.equal(new Set(kcals).size, kcals.length, 'two choices with the same food goal');
                for (const o of opts) {
                  assert.equal(o.kcal, makePlan({ ...p, pace: o.pace }).kcal);
                  assert.ok(o.kcal >= foodFloor(p));
                }
                // Whatever pace is saved, its plan is one of the choices (so one is always ticked).
                for (const pace of ['easy', 'steady', 'faster'] as Pace[]) assert.ok(kcals.includes(makePlan({ ...p, pace }).kcal));
              }
  assert.ok(shown > 1000, `only ${shown} people got a pace choice`);
});
