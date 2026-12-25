// WELCOME: from your goal to your whole plan in one go. A few friendly questions in three parts
// (you, your workouts, your food), then one page with everything: how much to eat, roughly when
// the goal could be reached (with a pace you can pick), the workout week and a week of meals.
// Also opened from Settings › My plan, to look at the plan or answer again.
// The wording is kind on purpose: no wrong answers, nothing that makes anyone feel bad.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice, Chips, QuestionBox } from '@/components/Choice';
import { Icon } from '@/components/Icon';
import { PlanGraph } from '@/components/PlanGraph';
import { QTitle } from '@/components/PlanPhotos';
import { AvoidQuestions, FoodGrid, InControlNote, KitGrid, MealGrid, PatternChoices, WhenQuestions, WhereCards } from '@/components/PlanQuestions';
import { MealWeek, usePlanWords, WorkoutWeek } from '@/components/PlanSummary';
import { Button, Field, NumberInput, toast } from '@/components/ui';
import { deviceRegion } from '@/food/region';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { dayKey, fmtInt, kgTo, LB_PER_KG, toKg, uid } from '@/lib/util';
import { PhotoBackground } from '@/look/backgrounds';
import { aimProtein } from '@/plan/coach';
import { buildMealPlan, rebuildMealPlan } from '@/plan/mealPlan';
import { paceOptions, sameMealAnswers, sameWorkoutAnswers, trainingPart, withAvoid, workoutAnswersOf, workoutDraftFrom, type WorkoutDraft } from '@/plan/onboarding';
import { healthyMinKg, makePlan, type PersonalPlan } from '@/plan/planMath';
import { buildWorkoutPlan } from '@/plan/workoutPlan';
import type { Eating, Goal, MealAnswers, Pace, Profile, Sex } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, maxWidth, photoTextShadow, radius, space } from '@/theme';

type Answers = Partial<Omit<Profile, 'createdAt'>>;
type StepId = 'goal' | 'about' | 'where' | 'kit' | 'when' | 'foods' | 'meals' | 'eat';
type Part = 'you' | 'workouts' | 'food';
const PART: Record<StepId, Part> = { goal: 'you', about: 'you', where: 'workouts', kit: 'workouts', when: 'workouts', foods: 'food', meals: 'food', eat: 'food' };
const PARTS: Part[] = ['you', 'workouts', 'food'];
const NO_MEAL_ANSWERS: MealAnswers = { foods: [], meals: [], avoid: [], pattern: 'snacks' };

function toProfile(a: Answers, createdAt: number): Profile | null {
  if (!a.goal || !a.age || !a.heightCm || !a.weightKg || !a.sex || !a.days || !a.place || !a.minutes || !a.eating || !a.pace) return null;
  return { goal: a.goal, age: a.age, heightCm: a.heightCm, weightKg: a.weightKg, goalKg: a.goalKg, sex: a.sex, days: a.days, place: a.place, minutes: a.minutes, workoutDays: a.workoutDays, eating: a.eating, pace: a.pace, createdAt };
}

export default function Welcome() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ show?: string }>();
  const saved = useApp(s => s.profile);
  const lastWeight = useApp(s => s.bodyWeight[s.bodyWeight.length - 1]?.kg);
  const weightUnit = useApp(s => s.settings.weightUnit);
  const setSetting = useApp(s => s.setSetting);
  const showSaved = params.show === 'plan' && !!saved;
  const [phase, setPhase] = useState<'ask' | 'build' | 'plan'>(showSaved ? 'plan' : 'ask');
  const [i, setI] = useState(0);
  const [a, setA] = useState<Answers>(() => (saved ? { ...saved } : { weightKg: lastWeight, pace: 'steady' }));
  // Answering again starts from the answers the current plans were made from.
  const [w, setW] = useState<WorkoutDraft>(() => workoutDraftFrom(saved, useApp.getState().plans.find(p => p.made)?.made));
  const [m, setM] = useState<MealAnswers>(() => {
    const mp = useApp.getState().mealPlan;
    return { ...(mp && !mp.own ? mp.answers : NO_MEAL_ANSWERS), region: deviceRegion() };
  });
  const [createdAt, setCreatedAt] = useState(() => (showSaved ? saved!.createdAt : Date.now()));
  const [viewing, setViewing] = useState(showSaved); // looking at the saved plan (not making a new one)
  const set = (patch: Answers) => setA(x => ({ ...x, ...patch }));
  const setWork = (patch: Partial<WorkoutDraft>) => setW(x => ({ ...x, ...patch }));

  // Home equipment is only asked about when training at home.
  const steps: StepId[] = ['goal', 'about', 'where', ...(w.where.includes('home') ? (['kit'] as const) : []), 'when', 'foods', 'meals', 'eat'];
  const step = steps[Math.min(i, steps.length - 1)];
  const last = steps.length - 1;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const skip = () => {
    if (!useApp.getState().settings.welcome) setSetting('welcome', 'skipped');
    leave();
  };

  const missing = (): string | null => {
    switch (step) {
      case 'goal':
        return a.goal ? null : t('welcome.pickOne');
      case 'about': {
        if (!a.age || a.age < 13 || a.age > 100) return t('welcome.checkAge');
        if (!a.heightCm || a.heightCm < 120 || a.heightCm > 230) return t('welcome.checkHeight');
        if (!a.weightKg || a.weightKg < 30 || a.weightKg > 300) return t('welcome.checkWeight');
        if (a.goalKg !== undefined && (a.goalKg < 30 || a.goalKg > 300)) return t('welcome.checkGoalWeight');
        // Never help someone plan to get under a healthy weight for their height.
        const lowest = healthyMinKg(a.heightCm);
        if (a.goalKg !== undefined && a.goalKg < a.weightKg && a.goalKg < lowest - 0.05)
          return t('welcome.goalTooLow', { w: `${kgTo(Math.ceil(lowest), weightUnit)} ${weightUnit}` });
        return a.sex ? null : t('welcome.pickBody');
      }
      case 'where':
        return w.where.length ? null : t('planMaker.pickWhere');
      case 'when':
        return !w.weekdays.length ? t('planMaker.pickDay') : !w.level ? t('welcome.answerAll') : null;
      case 'foods':
        return m.foods.length >= 3 ? null : t('planMaker.pickFoods');
      case 'eat':
        return a.eating ? null : t('welcome.answerAll');
      default:
        return null;
    }
  };
  const next = () => {
    const why = missing();
    if (why) return toast(why);
    if (i < last) return setI(i + 1);
    setCreatedAt(Date.now());
    setPhase('build');
  };
  const answerAgain = () => {
    setViewing(false);
    setI(0);
    setPhase('ask');
  };

  const asking = phase === 'ask';
  const showBack = (asking && i > 0) || (phase === 'plan' && !viewing);
  const showSkip = (asking && i === 0) || (phase === 'plan' && viewing);
  const back = () => {
    if (asking) return setI(i - 1);
    // From the new plan, back to the last question.
    setI(last);
    setPhase('ask');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <PhotoBackground />
      <View style={[st.top, { paddingTop: insets.top + space.sm }]}>
        {showBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={back} style={st.roundBtn} hitSlop={6}>
            <Icon name="back" size={22} />
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
        {asking ? <Progress steps={steps} i={i} /> : <View style={{ flex: 1 }} />}
        {showSkip ? (
          <Pressable accessibilityRole="button" onPress={phase === 'plan' ? leave : skip} style={st.skip} hitSlop={6}>
            <Text style={st.skipText}>{phase === 'plan' ? t('common.close') : t('welcome.notNow')}</Text>
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      {phase === 'build' ? (
        <Building onDone={() => setPhase('plan')} />
      ) : phase === 'plan' ? (
        viewing ? (
          <SavedPlan onChange={answerAgain} />
        ) : (
          <NewPlan answers={a} work={w} meals={m} createdAt={createdAt} onPace={pace => set({ pace })} onChange={answerAgain} />
        )
      ) : (
        <>
          <KeyboardAwareScrollView bottomOffset={24} contentContainerStyle={st.scroll} keyboardShouldPersistTaps="handled">
            <View style={st.inner}>
              {step === 'goal' && <GoalStep a={a} set={set} />}
              {step === 'about' && <AboutStep a={a} set={set} weightUnit={weightUnit} />}
              {step === 'where' && (
                <>
                  <Title title={t('planMaker.whereQ')} sub={t('planMaker.whereSub')} />
                  <WhereCards where={w.where} onChange={where => setWork({ where })} />
                </>
              )}
              {step === 'kit' && (
                <>
                  <Title title={t('planMaker.kitQ')} sub={t('planMaker.kitSub')} />
                  <KitGrid kit={w.kit} onChange={kit => setWork({ kit })} />
                </>
              )}
              {step === 'when' && (
                <>
                  <Title title={t('planMaker.whenQ')} sub={t('welcome.trainSub')} />
                  <WhenQuestions draft={w} onChange={setWork} />
                </>
              )}
              {step === 'foods' && (
                <>
                  <Title title={t('planMaker.foodsQ')} sub={t('planMaker.foodsSub')} />
                  <InControlNote />
                  <AvoidQuestions avoid={m.avoid} onChange={avoid => setM(x => withAvoid(x, avoid))} />
                  <QTitle>{t('planMaker.likeTitle')}</QTitle>
                  <FoodGrid foods={m.foods} avoid={m.avoid} region={m.region} onChange={foods => setM(x => ({ ...x, foods }))} />
                </>
              )}
              {step === 'meals' && (
                <>
                  <Title title={t('planMaker.mealsQ')} sub={t('planMaker.mealsSub')} />
                  <MealGrid meals={m.meals} onChange={meals => setM(x => ({ ...x, meals }))} />
                </>
              )}
              {step === 'eat' && (
                <>
                  <EatStep a={a} set={set} />
                  <QTitle>{t('planMaker.patternQ')}</QTitle>
                  <PatternChoices pattern={m.pattern} onChange={pattern => setM(x => ({ ...x, pattern }))} />
                </>
              )}
            </View>
          </KeyboardAwareScrollView>
          <View style={[st.bottom, { paddingBottom: insets.bottom + space.lg }]}>
            <Button title={i === last ? t('welcome.build') : t('welcome.next')} onPress={next} style={st.bigBtn} />
          </View>
        </>
      )}
    </View>
  );
}

/** Progress in three labelled parts (You, Workouts, Food), one bar per question page. */
function Progress({ steps, i }: { steps: StepId[]; i: number }) {
  const { t } = useTranslation();
  const now = PART[steps[i]];
  return (
    <View style={st.parts} accessible accessibilityLabel={t('welcome.stepOfPart', { n: i + 1, of: steps.length, part: t(`welcome.parts.${now}`) })}>
      {PARTS.map(p => {
        const mine = steps.flatMap((s, k) => (PART[s] === p ? [k] : []));
        return (
          <View key={p} style={{ flex: mine.length, gap: 5 }}>
            <Text style={[st.partLabel, p === now && st.partNow]} numberOfLines={1}>
              {t(`welcome.parts.${p}`)}
            </Text>
            <View style={st.bars}>
              {mine.map(k => (
                <View key={k} style={[st.bar, k <= i && { backgroundColor: colors.accent }]} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Title({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={{ marginBottom: space.lg, marginTop: space.sm }}>
      <Text style={st.h1} accessibilityRole="header">
        {title}
      </Text>
      {sub ? <Text style={st.lead}>{sub}</Text> : null}
    </View>
  );
}

type StepProps = { a: Answers; set: (p: Answers) => void };

function GoalStep({ a, set }: StepProps) {
  const { t } = useTranslation();
  const goals: { v: Goal; icon: 'trendDown' | 'workout' | 'favorite' | 'balance' }[] = [
    { v: 'lose', icon: 'trendDown' },
    { v: 'muscle', icon: 'workout' },
    { v: 'fit', icon: 'favorite' },
    { v: 'keep', icon: 'balance' },
  ];
  return (
    <>
      <Title title={t('welcome.hi')} sub={t('welcome.goalQ')} />
      {goals.map(g => (
        <Choice key={g.v} icon={g.icon} label={t(`welcome.goals.${g.v}`)} selected={a.goal === g.v} onPress={() => set({ goal: g.v })} />
      ))}
      <Text style={[st.note, { textAlign: 'center' }]}>{t('welcome.changeLater')}</Text>
    </>
  );
}

function AboutStep({ a, set, weightUnit }: StepProps & { weightUnit: 'kg' | 'lb' }) {
  const { t } = useTranslation();
  const shownKg = (kg?: number) => (kg === undefined ? undefined : kgTo(kg, weightUnit));
  return (
    <>
      <Title title={t('welcome.aboutTitle')} sub={t('welcome.aboutSub')} />
      <QuestionBox>
        <View style={st.grid}>
          <Field label={t('welcome.age')}>
            <NumberInput value={a.age} onChange={v => set({ age: v === undefined ? undefined : Math.round(v) })} accessibilityLabel={t('welcome.age')} />
          </Field>
          <Field label={t('welcome.height')}>
            <NumberInput value={a.heightCm} onChange={v => set({ heightCm: v === undefined ? undefined : Math.round(v) })} accessibilityLabel={t('welcome.height')} />
          </Field>
        </View>
        <View style={st.grid}>
          <Field label={t('welcome.weightNow', { unit: weightUnit })}>
            <NumberInput decimal value={shownKg(a.weightKg)} onChange={v => set({ weightKg: v === undefined ? undefined : toKg(v, weightUnit) })} accessibilityLabel={t('welcome.weightNow', { unit: weightUnit })} />
          </Field>
          <Field label={t('welcome.goalWeight', { unit: weightUnit })}>
            <NumberInput decimal value={shownKg(a.goalKg)} onChange={v => set({ goalKg: v === undefined ? undefined : toKg(v, weightUnit) })} placeholder={t('welcome.optional')} accessibilityLabel={t('welcome.goalWeight', { unit: weightUnit })} />
          </Field>
        </View>
      </QuestionBox>
      <QuestionBox title={t('welcome.bodyQ')}>
        <Chips<Sex>
          value={a.sex}
          onChange={v => set({ sex: v })}
          options={[
            { value: 'male', label: t('welcome.male') },
            { value: 'female', label: t('welcome.female') },
            { value: 'unsaid', label: t('welcome.unsaid') },
          ]}
        />
      </QuestionBox>
    </>
  );
}

function EatStep({ a, set }: StepProps) {
  const { t } = useTranslation();
  return (
    <>
      <Title title={t('welcome.eatTitle')} sub={t('welcome.eatSub')} />
      <QuestionBox>
        {(['less', 'right', 'more', 'unsure'] as Eating[]).map(v => (
          <Chips<Eating> key={v} value={a.eating} onChange={x => set({ eating: x })} options={[{ value: v, label: t(`welcome.eating.${v}`) }]} />
        ))}
      </QuestionBox>
    </>
  );
}

/** "Building your plan…": a short moment that ticks off what it's working out. */
function Building({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= 4) {
      const done = setTimeout(onDone, 500);
      return () => clearTimeout(done);
    }
    const timer = setTimeout(() => setN(x => x + 1), 650);
    return () => clearTimeout(timer);
  }, [n, onDone]);
  const items = ['energy', 'workouts', 'meals', 'pace'] as const;
  return (
    <View style={[st.inner, { flex: 1, justifyContent: 'center', paddingHorizontal: space.xl }]}>
      <ActivityIndicator size="large" color={colors.accent} style={{ marginBottom: space.xl, transform: [{ scale: 1.6 }] }} />
      <Text style={[st.h1, { textAlign: 'center' }]} accessibilityLiveRegion="polite">
        {t('welcome.building')}
      </Text>
      <Text style={[st.lead, { textAlign: 'center', marginBottom: space.xl }]}>{t('welcome.buildingSub')}</Text>
      <QuestionBox>
        {items.map((k, i) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, opacity: i <= n ? 1 : 0.55 }}>
            {i < n ? <Icon name="check" size={22} color={colors.good} /> : i === n ? <ActivityIndicator size="small" color={colors.accent} /> : <View style={st.dot} />}
            <Text style={{ color: colors.text, fontSize: font.body }}>{t(`welcome.steps.${k}`)}</Text>
          </View>
        ))}
      </QuestionBox>
    </View>
  );
}

function Tile({ big, small }: { big: string; small: string }) {
  return (
    <View style={st.tile}>
      <Text style={st.tileBig} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {big}
      </Text>
      <Text style={st.tileSmall}>{small}</Text>
    </View>
  );
}

/** The goal line with the graph (and the pace choice, while making a plan), then the four numbers. */
function PlanTop({ profile, plan, paces, onPace }: { profile: Profile; plan: PersonalPlan; paces?: ReturnType<typeof paceOptions>; onPace?: (p: Pace) => void }) {
  const { t } = useTranslation();
  const energy = useEnergy();
  const weightUnit = useApp(s => s.settings.weightUnit);
  const loc = deviceLocale();
  const w = (kg: number) => `${kgTo(kg, weightUnit)} ${weightUnit}`;
  const date = (ms: number) => new Date(ms).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const month = (ms: number) => new Date(ms).toLocaleDateString(loc, { month: 'long' });
  // Month and year on the pace buttons (the exact date is in the headline above them).
  const short = (ms: number) => new Date(ms).toLocaleDateString(loc, { month: 'short', year: 'numeric' });
  const perWeek = (kg: number) => `${(Math.round(Math.abs(weightUnit === 'lb' ? kg * LB_PER_KG : kg) * 100) / 100).toLocaleString(loc)} ${weightUnit}`;
  const headline =
    plan.goalDate && profile.goalKg !== undefined
      ? t('welcome.plan.reach', { w: w(profile.goalKg), date: date(plan.goalDate) })
      : t(`welcome.plan.goalLine.${profile.goal}`);
  const picked = paces?.find(o => o.kcal === plan.kcal)?.pace ?? profile.pace;
  return (
    <>
      <QuestionBox>
        <Text style={st.headline}>{headline}</Text>
        {plan.goalDate && profile.goalKg !== undefined && (
          <PlanGraph
            fromLabel={w(profile.weightKg)}
            toLabel={w(profile.goalKg)}
            startLabel={t('welcome.plan.now')}
            endLabel={month(plan.goalDate)}
            a11y={t('welcome.plan.graphA11y', { from: w(profile.weightKg), to: w(profile.goalKg), date: date(plan.goalDate) })}
          />
        )}
        {paces && paces.length > 0 && onPace && (
          <View style={{ gap: space.sm }}>
            <Text style={st.boxTitle}>{t('welcome.paceQ')}</Text>
            <Chips<Pace>
              value={picked}
              onChange={onPace}
              options={paces.map(o => ({ value: o.pace, label: t(`welcome.pace.${o.pace}`), sub: o.goalDate ? t('welcome.plan.by', { date: short(o.goalDate) }) : t('welcome.plan.perWeek', { w: perWeek(o.perWeek) }) }))}
            />
            <Text style={st.boxNote}>{paces.some(o => o.pace === 'steady') ? t('welcome.plan.paceNote') : t('welcome.safeNote')}</Text>
          </View>
        )}
      </QuestionBox>
      <View style={st.tiles}>
        <Tile big={energy.fmt(plan.kcal)} small={t('welcome.plan.foodADay')} />
        <Tile big={t('welcome.plan.workouts', { count: plan.workoutsPerWeek })} small={t('welcome.plan.aWeek', { min: plan.minutes })} />
        <Tile big={t('welcome.plan.steps', { n: fmtInt(plan.steps, loc) })} small={t('welcome.plan.aDay')} />
        <Tile big={t('welcome.plan.protein', { g: plan.proteinG })} small={t('welcome.plan.aDay')} />
      </View>
      {profile.age < 18 && profile.goal === 'lose' ? (
        <Text style={st.note}>{t('welcome.plan.young')}</Text>
      ) : plan.softened ? (
        <Text style={st.note}>{t('welcome.plan.gentle')}</Text>
      ) : null}
    </>
  );
}

/** The new plan, before it's saved: numbers, pace, workout week and meals, all from the answers. */
function NewPlan({ answers, work, meals, createdAt, onPace, onChange }: { answers: Answers; work: WorkoutDraft; meals: MealAnswers; createdAt: number; onPace: (p: Pace) => void; onChange: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const energy = useEnergy();
  const words = usePlanWords();
  const oldWorkout = useApp(s => s.plans.find(p => p.made));
  const oldMeals = useApp(s => s.mealPlan);
  const [planId] = useState(uid);
  const workAnswers = workoutAnswersOf(work);
  // The food maths counts the workouts just picked.
  const profile = toProfile({ ...answers, ...trainingPart(workAnswers) }, createdAt);
  if (!profile) return null;
  const plan = makePlan(profile);

  // Answering again keeps plans made from the same answers, with any changes made to them by hand.
  const keepWorkout = !!oldWorkout?.made && sameWorkoutAnswers(oldWorkout.made, workAnswers) && oldWorkout.made.goal === profile.goal;
  let n = 0;
  const workout = keepWorkout ? { plan: oldWorkout!, cardioPct: oldWorkout!.made!.cardioPct } : buildWorkoutPlan(workAnswers, profile.goal, words, () => `${planId}-${n++}`);
  const keepMeals = !!oldMeals && !oldMeals.own && sameMealAnswers(oldMeals.answers, meals);
  const mealPlan = keepMeals ? (oldMeals!.kcal === plan.kcal ? oldMeals! : aimProtein(rebuildMealPlan(oldMeals!, plan.kcal), plan.proteinG)) : aimProtein(buildMealPlan(meals, plan.kcal), plan.proteinG);
  const replaces = !!oldWorkout && !keepWorkout ? (!!oldMeals && !keepMeals ? 'replaces' : 'replacesWorkout') : !!oldMeals && !keepMeals ? 'replacesMeals' : null;

  const start = () => {
    const s = useApp.getState();
    s.setProfile(profile);
    s.setSetting('calorieGoal', plan.kcal);
    s.setSetting('autoKcal', plan.kcal);
    s.setSetting('kcalAdjust', 0); // a new plan starts fresh
    s.setSetting('proteinGoal', plan.proteinG);
    s.setSetting('stepGoal', plan.steps);
    s.setSetting('welcome', 'done');
    if (!keepWorkout) s.saveMadePlan({ ...workout.plan, id: planId, made: { ...workAnswers, goal: profile.goal, cardioPct: workout.cardioPct } });
    s.saveMealPlan(mealPlan);
    // Save today's weight too, so Progress can show the journey from day one.
    if (!s.bodyWeight.some(b => b.date === dayKey())) s.logBodyWeight(profile.weightKg);
    toast(t('welcome.plan.saved'));
    router.replace('/');
  };

  return (
    <>
      <ScrollView contentContainerStyle={st.scroll}>
        <View style={st.inner}>
          <Title title={t('welcome.plan.ready')} sub={plan.goalDate ? t('welcome.plan.follow') : undefined} />
          <PlanTop profile={profile} plan={plan} paces={paceOptions(profile)} onPace={onPace} />

          <Text style={st.section} accessibilityRole="header">
            {t('welcome.plan.workoutsTitle')}
          </Text>
          <Text style={st.note}>{t(`planMaker.whyText.${profile.goal}`)}</Text>
          <WorkoutWeek plan={workout.plan} cardioPct={workout.cardioPct} />
          {workAnswers.level === 'new' && <Text style={st.note}>{t('planMaker.easyStart')}</Text>}

          <Text style={st.section} accessibilityRole="header">
            {t('welcome.plan.mealsTitle')}
          </Text>
          <Text style={st.note}>{t('welcome.plan.mealsLine', { food: energy.fmt(plan.kcal) })}</Text>
          <MealWeek plan={mealPlan} kcal={plan.kcal} />

          <Text style={[st.note, { marginTop: space.sm }]}>{t('welcome.plan.yourWay')}</Text>
          {replaces && <Text style={[st.note, { color: '#ffb088' }]}>{t(`welcome.plan.${replaces}`)}</Text>}
          <Text style={st.note}>{t('welcome.plan.estimate')}</Text>
        </View>
      </ScrollView>
      <View style={[st.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        <Button title={t('welcome.plan.start')} onPress={start} style={st.bigBtn} />
        <Button variant="ghost" title={t('welcome.plan.change')} onPress={onChange} />
      </View>
    </>
  );
}

/** The saved plan (from Settings › My plan). */
function SavedPlan({ onChange }: { onChange: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const profile = useApp(s => s.profile);
  if (!profile) return null;
  const plan = makePlan(profile);
  return (
    <>
      <ScrollView contentContainerStyle={st.scroll}>
        <View style={st.inner}>
          <Title title={t('welcome.plan.yours')} sub={plan.goalDate ? t('welcome.plan.follow') : undefined} />
          <PlanTop profile={profile} plan={plan} />
          <Text style={st.note}>{t('welcome.plan.estimate')}</Text>
        </View>
      </ScrollView>
      <View style={[st.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        <Button title={t('common.done')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={st.bigBtn} />
        <Button variant="ghost" title={t('welcome.plan.change')} onPress={onChange} />
      </View>
    </>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.sm },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(15,17,21,0.5)', alignItems: 'center', justifyContent: 'center' },
  parts: { flex: 1, flexDirection: 'row', gap: 10 },
  partLabel: { color: colors.onPhoto, fontSize: 12, fontWeight: '700', opacity: 0.75, ...photoTextShadow },
  partNow: { color: colors.text, opacity: 1 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  skip: { minHeight: 44, minWidth: 44, paddingHorizontal: space.sm, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: colors.text, fontSize: font.body, fontWeight: '600', ...photoTextShadow },
  scroll: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  inner: { width: '100%', maxWidth, alignSelf: 'center' },
  h1: { color: colors.text, fontSize: 30, fontWeight: '800', ...photoTextShadow },
  lead: { color: colors.onPhoto, fontSize: font.title, lineHeight: 24, marginTop: space.sm, ...photoTextShadow },
  note: { color: colors.onPhoto, fontSize: font.small + 1, lineHeight: 20, marginBottom: space.sm, ...photoTextShadow },
  section: { color: colors.text, fontSize: 22, fontWeight: '800', marginTop: space.lg, marginBottom: space.xs, ...photoTextShadow },
  grid: { flexDirection: 'row', gap: space.md, flexWrap: 'wrap' },
  bottom: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm, width: '100%', maxWidth: maxWidth + space.lg * 2, alignSelf: 'center' },
  bigBtn: { minHeight: 56, borderRadius: radius.xl },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)' },
  headline: { color: '#ffb088', fontSize: 24, fontWeight: '800' },
  boxTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  boxNote: { color: colors.text2, fontSize: font.small, lineHeight: 19 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.md },
  tile: { flexBasis: '46%', flexGrow: 1, backgroundColor: colors.glass, borderColor: colors.glassLine, borderWidth: 1, borderRadius: radius.xl, padding: space.md },
  tileBig: { color: colors.text, fontSize: 22, fontWeight: '800' },
  tileSmall: { color: colors.onPhoto, fontSize: font.small, marginTop: 2 },
});
