// Built-in exercises and starter plans that ship with FitLog.
import type { Equipment, Exercise, ExerciseKind, MuscleGroup, Plan } from './types';

type Row = [name: string, group: MuscleGroup, equipment: Equipment, kind?: ExerciseKind];

const ROWS: Row[] = [
  // Chest
  ['Bench press', 'chest', 'barbell'],
  ['Incline bench press', 'chest', 'barbell'],
  ['Dumbbell bench press', 'chest', 'dumbbell'],
  ['Incline dumbbell press', 'chest', 'dumbbell'],
  ['Chest fly', 'chest', 'dumbbell'],
  ['Cable crossover', 'chest', 'cable'],
  ['Chest press machine', 'chest', 'machine'],
  ['Push-up', 'chest', 'bodyweight', 'bodyweight'],
  ['Incline push-up', 'chest', 'bodyweight', 'bodyweight'],
  ['Dips', 'chest', 'bodyweight', 'bodyweight'],
  // Back
  ['Deadlift', 'back', 'barbell'],
  ['Barbell row', 'back', 'barbell'],
  ['Dumbbell row', 'back', 'dumbbell'],
  ['Pull-up', 'back', 'bodyweight', 'bodyweight'],
  ['Chin-up', 'back', 'bodyweight', 'bodyweight'],
  ['Lat pulldown', 'back', 'cable'],
  ['Seated cable row', 'back', 'cable'],
  ['T-bar row', 'back', 'barbell'],
  ['Back extension', 'back', 'bodyweight', 'bodyweight'],
  ['Inverted row', 'back', 'bodyweight', 'bodyweight'],
  ['Resistance band row', 'back', 'band', 'bodyweight'],
  // Shoulders
  ['Overhead press', 'shoulders', 'barbell'],
  ['Dumbbell shoulder press', 'shoulders', 'dumbbell'],
  ['Arnold press', 'shoulders', 'dumbbell'],
  ['Lateral raise', 'shoulders', 'dumbbell'],
  ['Front raise', 'shoulders', 'dumbbell'],
  ['Rear delt fly', 'shoulders', 'dumbbell'],
  ['Face pull', 'shoulders', 'cable'],
  ['Shrug', 'shoulders', 'dumbbell'],
  ['Pike push-up', 'shoulders', 'bodyweight', 'bodyweight'],
  // Legs
  ['Squat', 'legs', 'barbell'],
  ['Front squat', 'legs', 'barbell'],
  ['Goblet squat', 'legs', 'dumbbell'],
  ['Bodyweight squat', 'legs', 'bodyweight', 'bodyweight'],
  ['Leg press', 'legs', 'machine'],
  ['Romanian deadlift', 'legs', 'barbell'],
  ['Lunge', 'legs', 'dumbbell'],
  ['Walking lunge', 'legs', 'bodyweight', 'bodyweight'],
  ['Bulgarian split squat', 'legs', 'dumbbell'],
  ['Step-up', 'legs', 'dumbbell'],
  ['Leg curl', 'legs', 'machine'],
  ['Leg extension', 'legs', 'machine'],
  ['Hip thrust', 'legs', 'barbell'],
  ['Glute bridge', 'legs', 'bodyweight', 'bodyweight'],
  ['Calf raise', 'legs', 'machine'],
  ['Wall sit', 'legs', 'bodyweight', 'time'],
  // Arms
  ['Bicep curl', 'arms', 'dumbbell'],
  ['Barbell curl', 'arms', 'barbell'],
  ['Hammer curl', 'arms', 'dumbbell'],
  ['Preacher curl', 'arms', 'machine'],
  ['Tricep pushdown', 'arms', 'cable'],
  ['Skull crusher', 'arms', 'barbell'],
  ['Overhead tricep extension', 'arms', 'dumbbell'],
  ['Close-grip bench press', 'arms', 'barbell'],
  ['Bench dip', 'arms', 'bodyweight', 'bodyweight'],
  ['Diamond push-up', 'arms', 'bodyweight', 'bodyweight'],
  // Core
  ['Plank', 'core', 'bodyweight', 'time'],
  ['Side plank', 'core', 'bodyweight', 'time'],
  ['Crunch', 'core', 'bodyweight', 'bodyweight'],
  ['Sit-up', 'core', 'bodyweight', 'bodyweight'],
  ['Hanging leg raise', 'core', 'bodyweight', 'bodyweight'],
  ['Lying leg raise', 'core', 'bodyweight', 'bodyweight'],
  ['Russian twist', 'core', 'bodyweight', 'bodyweight'],
  ['Mountain climber', 'core', 'bodyweight', 'time'],
  ['Bicycle crunch', 'core', 'bodyweight', 'bodyweight'],
  ['Cable crunch', 'core', 'cable'],
  ['Ab wheel rollout', 'core', 'none', 'bodyweight'],
  // Full body
  ['Burpee', 'fullBody', 'bodyweight', 'bodyweight'],
  ['Kettlebell swing', 'fullBody', 'kettlebell'],
  ['Clean and press', 'fullBody', 'barbell'],
  ['Thruster', 'fullBody', 'dumbbell'],
  ['Jumping jacks', 'fullBody', 'bodyweight', 'time'],
  ["Farmer's walk", 'fullBody', 'dumbbell', 'time'],
  // Cardio
  ['Running', 'cardio', 'none', 'cardio'],
  ['Treadmill', 'cardio', 'cardioMachine', 'cardio'],
  ['Walking', 'cardio', 'none', 'cardio'],
  ['Cycling', 'cardio', 'none', 'cardio'],
  ['Stationary bike', 'cardio', 'cardioMachine', 'cardio'],
  ['Rowing machine', 'cardio', 'cardioMachine', 'cardio'],
  ['Elliptical', 'cardio', 'cardioMachine', 'cardio'],
  ['Stair climber', 'cardio', 'cardioMachine', 'cardio'],
  ['Swimming', 'cardio', 'none', 'cardio'],
  ['Jump rope', 'cardio', 'none', 'time'],
];

export const exerciseIdFromName = (name: string) => 'ex-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');

export const BUILT_IN_EXERCISES: Exercise[] = ROWS.map(([name, group, equipment, kind = 'weight']) => ({
  id: exerciseIdFromName(name),
  name,
  group,
  equipment,
  kind,
}));

export const MUSCLE_GROUPS: MuscleGroup[] = ['chest', 'back', 'shoulders', 'legs', 'arms', 'core', 'fullBody', 'cardio', 'other'];

// ---------- Starter plans ----------
// Written with names; turned into real plans (with ids) when the app starts fresh or the user adds one.
type PlanTemplate = { key: string; name: string; description: string; days: { name: string; items: [string, number, number][] }[] };

export const PLAN_TEMPLATES: PlanTemplate[] = [
  {
    key: 'beginner-full-body',
    name: 'Beginner full body (3 days)',
    description: 'Three full-body workouts a week. A great place to start.',
    days: [
      { name: 'Workout A', items: [['Squat', 3, 8], ['Bench press', 3, 8], ['Barbell row', 3, 8], ['Plank', 3, 30]] },
      { name: 'Workout B', items: [['Deadlift', 3, 5], ['Overhead press', 3, 8], ['Lat pulldown', 3, 10], ['Lunge', 3, 10]] },
      { name: 'Workout C', items: [['Leg press', 3, 10], ['Dumbbell bench press', 3, 10], ['Seated cable row', 3, 10], ['Bicep curl', 3, 12], ['Tricep pushdown', 3, 12]] },
    ],
  },
  {
    key: 'push-pull-legs',
    name: 'Push / Pull / Legs',
    description: 'Classic split: chest, shoulders and triceps; back and biceps; legs.',
    days: [
      { name: 'Push', items: [['Bench press', 3, 8], ['Overhead press', 3, 10], ['Incline dumbbell press', 3, 10], ['Lateral raise', 3, 12], ['Tricep pushdown', 3, 12]] },
      { name: 'Pull', items: [['Deadlift', 3, 5], ['Lat pulldown', 3, 10], ['Barbell row', 3, 10], ['Face pull', 3, 15], ['Bicep curl', 3, 12]] },
      { name: 'Legs', items: [['Squat', 3, 8], ['Romanian deadlift', 3, 10], ['Leg press', 3, 12], ['Calf raise', 3, 15], ['Hanging leg raise', 3, 12]] },
    ],
  },
  {
    key: 'upper-lower',
    name: 'Upper / Lower (4 days)',
    description: 'Four days a week, alternating upper body and lower body.',
    days: [
      { name: 'Upper 1', items: [['Bench press', 4, 6], ['Barbell row', 4, 8], ['Overhead press', 3, 10], ['Lat pulldown', 3, 10], ['Bicep curl', 3, 12]] },
      { name: 'Lower 1', items: [['Squat', 4, 6], ['Romanian deadlift', 3, 8], ['Leg curl', 3, 12], ['Calf raise', 4, 15]] },
      { name: 'Upper 2', items: [['Incline dumbbell press', 4, 10], ['Pull-up', 4, 8], ['Dumbbell shoulder press', 3, 10], ['Seated cable row', 3, 12], ['Skull crusher', 3, 12]] },
      { name: 'Lower 2', items: [['Deadlift', 3, 5], ['Bulgarian split squat', 3, 10], ['Leg extension', 3, 12], ['Hip thrust', 3, 10], ['Plank', 3, 45]] },
    ],
  },
  {
    key: 'home-no-equipment',
    name: 'Home workout (no equipment)',
    description: 'Train anywhere with just your body weight.',
    days: [
      { name: 'Day 1', items: [['Push-up', 3, 12], ['Bodyweight squat', 3, 20], ['Inverted row', 3, 10], ['Glute bridge', 3, 15], ['Plank', 3, 40]] },
      { name: 'Day 2', items: [['Pike push-up', 3, 10], ['Walking lunge', 3, 12], ['Bench dip', 3, 12], ['Bicycle crunch', 3, 20], ['Burpee', 3, 10]] },
      { name: 'Day 3', items: [['Diamond push-up', 3, 10], ['Wall sit', 3, 45], ['Back extension', 3, 15], ['Mountain climber', 3, 40], ['Side plank', 3, 30]] },
    ],
  },
];

export function planFromTemplate(t: PlanTemplate, makeId: () => string): Plan {
  return {
    id: makeId(),
    name: t.name,
    description: t.description,
    updatedAt: Date.now(),
    days: t.days.map(d => ({
      id: makeId(),
      name: d.name,
      items: d.items.map(([name, sets, reps]) => ({ exerciseId: exerciseIdFromName(name), sets, reps })),
    })),
  };
}
