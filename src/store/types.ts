// The shape of everything FitLog saves.
// Weights are always stored in kg and distances in km; they are converted for display.

export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'legs' | 'arms' | 'core' | 'cardio' | 'fullBody' | 'other';
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'band' | 'cardioMachine' | 'none';

/** How sets of this exercise are recorded. */
export type ExerciseKind =
  | 'weight' // weight × reps (bench press)
  | 'bodyweight' // reps, optional extra weight (pull-up)
  | 'time' // seconds (plank)
  | 'cardio'; // distance + minutes (running)

export interface Exercise {
  id: string;
  name: string; // English name; translated through i18n key `ex.<id>` when available
  group: MuscleGroup;
  equipment: Equipment;
  kind: ExerciseKind;
  custom?: boolean;
}

export interface WorkoutSet {
  weight?: number; // kg
  reps?: number;
  seconds?: number;
  distance?: number; // km
  done: boolean;
}

export interface WorkoutEntry {
  id: string;
  exerciseId: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  name: string;
  start: number; // ms
  end?: number; // ms, set when finished
  /** false while a new workout waits for "Start workout" (the clock starts then). Missing = started. */
  started?: boolean;
  planId?: string;
  dayId?: string;
  entries: WorkoutEntry[];
  updatedAt: number;
}

export interface PlanItem {
  exerciseId: string;
  sets: number;
  reps: number; // reps, or seconds for `time` exercises, or minutes for `cardio`
}

export interface PlanDay {
  id: string;
  name: string;
  items: PlanItem[];
}

export interface Plan {
  id: string;
  name: string;
  description?: string;
  days: PlanDay[];
  updatedAt: number;
  /** Which plan day is on each weekday, Monday first (7 entries; null = rest day). Made by the Plans questions. */
  schedule?: (string | null)[];
  /** The answers this plan was made from (only for plans FitLog made for you). */
  made?: WorkoutAnswers & { goal: Goal; cardioPct: number };
}

// ---------- Plans made from the Plans questions ----------
export type TrainWhere = 'gym' | 'home' | 'outside';
export type HomeKit = 'none' | 'dumbbells' | 'bands' | 'kettlebell' | 'pullup' | 'bench' | 'rope' | 'cardio';
export type TrainLevel = 'new' | 'some' | 'often';

export interface WorkoutAnswers {
  where: TrainWhere[];
  kit: HomeKit[];
  weekdays: number[]; // 0 = Monday … 6 = Sunday
  minutes: number;
  level: TrainLevel;
}

export type FoodLike =
  | 'chicken' | 'beef' | 'fish' | 'eggs' | 'rice' | 'pap' | 'potatoes' | 'bread' | 'pasta'
  | 'beans' | 'veg' | 'salad' | 'fruit' | 'dairy' | 'cheese' | 'nuts' | 'oats' | 'avocado' | 'shake';
export type MealLike =
  | 'oatsfruit' | 'eggtoast' | 'pancakes' | 'curry' | 'wrap' | 'sandwich'
  | 'pastadish' | 'stew' | 'bigsalad' | 'burger' | 'stirfry' | 'pizza';
export type FoodAvoid = 'vegetarian' | 'noPork' | 'noFish' | 'noDairy' | 'halal';
export type EatPattern = 'three' | 'snacks' | 'five';

export interface MealAnswers {
  foods: FoodLike[];
  meals: MealLike[];
  avoid: FoodAvoid[];
  pattern: EatPattern;
  /** The phone's country when the plan was made (e.g. 'ZA'), so it suggests foods people there eat. */
  region?: string | null;
}

/** A food of your own in a plan meal: numbers per 100 g/ml (scanned or searched foods) or per portion (foods you typed in). */
export interface PlanOwnFood {
  name: string;
  unit?: 'g' | 'ml';
  per100?: Per100;
  /** For a food typed in by portion: what one portion is, and its numbers. */
  portion?: string;
  each?: Per100;
}

/** One food in a plan meal. */
export interface MealItem {
  food: string; // an everyday food id (src/food/common.ts), or 'own' (see `own`)
  g: number; // grams or ml; for an own food counted in portions (`own.each`): how many portions
  own?: PlanOwnFood;
}

/** One meal in the meal plan: an idea (e.g. "Chicken curry with rice") with amounts that fit the day. */
export interface PlanMeal {
  idea: string;
  slot: Meal;
  items: MealItem[];
  kcal: number;
  protein: number;
  carbs?: number;
  fat?: number;
  /** Changed by hand in the meal editor: the app never resizes it to fit the day. */
  custom?: boolean;
  /** The name they gave it (a meal they saved, like "Homemade steak and potatoes"): shown instead of the idea's. */
  name?: string;
}

export interface MealPlan {
  kcal: number; // the daily target it was made for
  answers: MealAnswers;
  days: PlanMeal[][]; // 7 days, Monday first
  updatedAt: number;
  /** Made by hand with "Make my own meals": the app never changes these meals (not even for a new food goal). */
  own?: boolean;
}

/** Nutrition per 100 g (or 100 ml for drinks). */
export interface Per100 {
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

export interface FoodItem {
  id: string;
  name: string;
  kcal: number;
  protein?: number; // grams
  carbs?: number; // grams
  fat?: number; // grams
  meal: Meal;
  time: number;
  // Set when the food came from the food database or a barcode, so it can be added again with a different amount.
  amount?: number; // grams or ml eaten
  unit?: 'g' | 'ml';
  barcode?: string;
  brand?: string;
  per100?: Per100;
  /** Set when it was added with "I ate it" from the meal plan: '<YYYY-MM-DD>#<meal number>'. */
  planMeal?: string;
}
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface DayLog {
  waterMl: number;
  steps: number;
  food: FoodItem[];
}

export interface BodyWeightEntry {
  date: string; // YYYY-MM-DD
  kg: number;
}

export type WeightUnit = 'kg' | 'lb';
export type DistanceUnit = 'km' | 'mi';
/** Food energy is always stored in kcal; kJ is only for showing and typing (1 kcal = 4.184 kJ). */
export type EnergyUnit = 'kcal' | 'kJ';

export interface Settings {
  language: string; // 'auto' or a language code like 'en'
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  energyUnit: EnergyUnit;
  waterGoalMl: number;
  glassMl: number;
  stepGoal: number;
  calorieGoal: number; // kcal
  proteinGoal: number;
  restSeconds: number;
  interval: { work: number; rest: number; rounds: number };
  photoBackgrounds: boolean; // nature / runner photos behind the app
  workoutView: 'focus' | 'list'; // one set at a time, or every set in a list
  welcome?: 'done' | 'skipped'; // the welcome questions were answered or skipped
  /** The food goal the plan maths last set. While calorieGoal still equals it, the goal follows the maths. */
  autoKcal?: number;
  /** kcal a day added (+) or taken off (−) by weekly check-ins, on top of the plan maths. */
  kcalAdjust?: number;
  /** The day of the last weekly check-in (YYYY-MM-DD). */
  lastCheckIn?: string;
}

// ---------- Personal plan (from the welcome questions) ----------
export type Goal = 'lose' | 'muscle' | 'fit' | 'keep';
export type Sex = 'male' | 'female' | 'unsaid';
export type TrainDays = 'low' | 'mid' | 'high'; // 0–2, 3–4, 5+ days a week
export type TrainPlace = 'gym' | 'homeWeights' | 'homeNone' | 'outside';
export type Eating = 'less' | 'right' | 'more' | 'unsure';
export type Pace = 'easy' | 'steady' | 'faster';

export interface Profile {
  goal: Goal;
  age: number;
  heightCm: number;
  weightKg: number;
  goalKg?: number;
  sex: Sex;
  days: TrainDays;
  place: TrainPlace;
  minutes: number;
  /** Workouts a week from the made workout plan (overrides `days` in the food maths). */
  workoutDays?: number;
  eating: Eating;
  pace: Pace;
  createdAt: number; // when the plan was made (the goal date counts from here)
}

// ---------- Your own foods and saved meals ----------
/** A food the person typed in themselves, with the energy for one portion. */
export interface MyFood {
  id: string;
  name: string;
  portion: string; // e.g. "1 plate"
  kcal: number;
  protein?: number;
  updatedAt: number;
}

/** One food inside a saved meal (the same fields a logged food has). */
export type MealPart = Pick<FoodItem, 'name' | 'kcal' | 'protein' | 'carbs' | 'fat' | 'amount' | 'unit' | 'barcode' | 'brand' | 'per100'>;

/** A group of foods saved together, e.g. "My breakfast", added with one tap. */
export interface MyMeal {
  id: string;
  name: string;
  items: MealPart[];
  updatedAt: number;
}

export type CurrentPlan = { planId: string; dayIndex: number };

/** Bookkeeping for cloud sync (see src/sync). Keys look like 'workout:abc' or 'settings'. */
export interface SyncMeta {
  stamps: Record<string, number>; // key -> time of its latest change (ms); missing = never changed (a default)
  tombs: Record<string, number>; // key -> time it was deleted
  dirty: Record<string, 1>; // keys changed on this device that the cloud doesn't have yet
  cursor: string | null; // server time of the newest cloud change this device has fetched
  userId: string | null; // the account this data belongs to (null = never signed in)
  lastSync: number | null; // when a sync last finished without errors
}

// ---------- Challenges, record goals and body measurements ----------
/** What a challenge counts. */
export type ChallengeKind = 'steps' | 'workouts' | 'reps' | 'tick' | 'protein' | 'water';

export interface Challenge {
  id: string;
  name: string;
  kind: ChallengeKind;
  /** The first day (YYYY-MM-DD). */
  start: string;
  /** How many days you need to hit it on, or with `perWeek` how many weeks. */
  length: number;
  /** Set for weekly challenges: days (or workouts) needed each week. */
  perWeek?: number;
  /** Per day: steps, reps (seconds for timed exercises), or ml of water. */
  target?: number;
  /** For `reps`: the exercise whose sets also count. */
  exerciseId?: string;
  /** For `tick` with a time that grows each day, in seconds: [first day, last day] (the 30-day plank). */
  ramp?: [number, number];
  /** What you added by hand on each day (reps or seconds; 1 = ticked). */
  log?: Record<string, number>;
  /** Daily reminder, minutes after midnight. */
  remindAt?: number | null;
  /** Set when you stop it before it's done. */
  stoppedAt?: number;
  /** Which ready-made challenge it came from. */
  preset?: string;
  updatedAt: number;
}

/** A record you want to reach, like bench press 100 kg × 5 or 5 km under 25 minutes. */
export interface RecordGoal {
  id: string;
  exerciseId: string;
  weight?: number; // kg
  reps?: number;
  seconds?: number; // time exercises; for cardio, the time to beat
  distance?: number; // km (cardio)
  by?: string; // YYYY-MM-DD, optional
  createdAt: number;
  updatedAt: number;
}

/** A record you did outside the app (a parkrun, a lift at a friend's gym). */
export interface HandRecord {
  id: string;
  what: string;
  result: string;
  date: string; // YYYY-MM-DD
  updatedAt: number;
}

export type MeasureKey = 'waist' | 'chest' | 'hips' | 'arm' | 'thigh';
/** Body measurements on one day, all in cm. */
export type Measure = Partial<Record<MeasureKey, number>>;

export interface AppData {
  version: number;
  settings: Settings;
  customExercises: Exercise[];
  plans: Plan[];
  currentPlan: CurrentPlan | null;
  workouts: Workout[]; // finished workouts, oldest first
  active: Workout | null; // workout in progress
  days: Record<string, DayLog>; // 'YYYY-MM-DD' -> log
  bodyWeight: BodyWeightEntry[]; // sorted by date
  profile: Profile | null; // answers to the welcome questions
  myFoods: MyFood[];
  myMeals: MyMeal[];
  mealPlan: MealPlan | null;
  challenges: Challenge[];
  recordGoals: RecordGoal[];
  handRecords: HandRecord[];
  measures: Record<string, Measure>; // 'YYYY-MM-DD' -> measurements
  sync: SyncMeta;
}
