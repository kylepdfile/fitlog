// WELCOME: a few friendly questions, then a personal plan: how much to eat, how often to train,
// steps, protein, and roughly when the goal could be reached. Also opened from Settings › My plan.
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
import { Button, Field, NumberInput, toast } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { dayKey, fmtInt, kgTo, toKg } from '@/lib/util';
import { PhotoBackground } from '@/look/backgrounds';
import { makePlan, starterPlanKey } from '@/plan/planMath';
import { PLAN_TEMPLATES } from '@/store/library';
import type { Eating, Goal, Pace, Profile, Sex, TrainDays, TrainPlace } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, maxWidth, photoTextShadow, radius, space } from '@/theme';

type Answers = Partial<Omit<Profile, 'createdAt'>>;

const STEPS = 4; // question pages before "building your plan"

function toProfile(a: Answers, createdAt: number): Profile | null {
  if (!a.goal || !a.age || !a.heightCm || !a.weightKg || !a.sex || !a.days || !a.place || !a.minutes || !a.eating || !a.pace) return null;
  return { goal: a.goal, age: a.age, heightCm: a.heightCm, weightKg: a.weightKg, goalKg: a.goalKg, sex: a.sex, days: a.days, place: a.place, minutes: a.minutes, eating: a.eating, pace: a.pace, createdAt };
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
  const [step, setStep] = useState(showSaved ? STEPS + 1 : 0);
  const [a, setA] = useState<Answers>(() => (saved ? { ...saved } : { weightKg: lastWeight, pace: 'steady', minutes: 45 }));
  const [createdAt, setCreatedAt] = useState(() => (showSaved ? saved!.createdAt : Date.now()));
  const [viewing, setViewing] = useState(showSaved); // looking at the saved plan (not making a new one)
  const set = (patch: Answers) => setA(x => ({ ...x, ...patch }));

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const skip = () => {
    if (!useApp.getState().settings.welcome) setSetting('welcome', 'skipped');
    leave();
  };

  const missing = (): string | null => {
    if (step === 0 && !a.goal) return t('welcome.pickOne');
    if (step === 1) {
      if (!a.age || a.age < 13 || a.age > 100) return t('welcome.checkAge');
      if (!a.heightCm || a.heightCm < 120 || a.heightCm > 230) return t('welcome.checkHeight');
      if (!a.weightKg || a.weightKg < 30 || a.weightKg > 300) return t('welcome.checkWeight');
      if (a.goalKg !== undefined && (a.goalKg < 30 || a.goalKg > 300)) return t('welcome.checkGoalWeight');
      if (!a.sex) return t('welcome.pickBody');
    }
    if (step === 2 && (!a.days || !a.place || !a.minutes)) return t('welcome.answerAll');
    if (step === 3 && (!a.eating || !a.pace)) return t('welcome.answerAll');
    return null;
  };
  const next = () => {
    const why = missing();
    if (why) return toast(why);
    if (step === STEPS - 1) setCreatedAt(Date.now());
    setStep(s => s + 1);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <PhotoBackground />
      <View style={[st.top, { paddingTop: insets.top + space.sm }]}>
        {step > 0 && step < STEPS ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => setStep(s => s - 1)} style={st.roundBtn} hitSlop={6}>
            <Icon name="back" size={22} />
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
        {step < STEPS ? (
          <View style={st.bars} accessibilityLabel={t('welcome.stepOf', { n: step + 1, of: STEPS })}>
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={[st.bar, i <= step && { backgroundColor: colors.accent }]} />
            ))}
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {step === 0 || (step > STEPS && viewing) ? (
          <Pressable accessibilityRole="button" onPress={step > STEPS ? leave : skip} style={st.skip} hitSlop={6}>
            <Text style={st.skipText}>{step > STEPS ? t('common.close') : t('welcome.notNow')}</Text>
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      {step === STEPS ? (
        <Building onDone={() => setStep(STEPS + 1)} />
      ) : step > STEPS ? (
        <PlanPage
          answers={a}
          createdAt={createdAt}
          viewing={viewing}
          onChange={() => {
            setViewing(false);
            setStep(0);
          }}
        />
      ) : (
        <>
          <KeyboardAwareScrollView bottomOffset={24} contentContainerStyle={st.scroll} keyboardShouldPersistTaps="handled">
            <View style={st.inner}>
              {step === 0 && <GoalStep a={a} set={set} />}
              {step === 1 && <AboutStep a={a} set={set} weightUnit={weightUnit} />}
              {step === 2 && <TrainStep a={a} set={set} />}
              {step === 3 && <EatStep a={a} set={set} />}
            </View>
          </KeyboardAwareScrollView>
          <View style={[st.bottom, { paddingBottom: insets.bottom + space.lg }]}>
            <Button title={step === STEPS - 1 ? t('welcome.build') : t('welcome.next')} onPress={next} style={st.bigBtn} />
          </View>
        </>
      )}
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

function TrainStep({ a, set }: StepProps) {
  const { t } = useTranslation();
  return (
    <>
      <Title title={t('welcome.trainTitle')} sub={t('welcome.trainSub')} />
      <QuestionBox title={t('welcome.daysQ')}>
        <Chips<TrainDays>
          value={a.days}
          onChange={v => set({ days: v })}
          options={[
            { value: 'low', label: t('welcome.days.low') },
            { value: 'mid', label: t('welcome.days.mid') },
            { value: 'high', label: t('welcome.days.high') },
          ]}
        />
      </QuestionBox>
      <QuestionBox title={t('welcome.placeQ')}>
        <Chips<TrainPlace>
          wrap
          value={a.place}
          onChange={v => set({ place: v })}
          options={(['gym', 'homeWeights', 'homeNone', 'outside'] as const).map(v => ({ value: v, label: t(`welcome.place.${v}`) }))}
        />
      </QuestionBox>
      <QuestionBox title={t('welcome.minutesQ')}>
        <Chips<number>
          value={a.minutes}
          onChange={v => set({ minutes: v })}
          options={[
            { value: 20, label: t('welcome.min', { n: 20 }) },
            { value: 45, label: t('welcome.min', { n: 45 }) },
            { value: 60, label: t('welcome.hourPlus') },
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
      {a.goal !== 'keep' && a.goal !== 'fit' && (
        <QuestionBox title={t('welcome.paceQ')}>
          <Chips<Pace>
            value={a.pace}
            onChange={v => set({ pace: v })}
            options={[
              { value: 'easy', label: t('welcome.pace.easy') },
              { value: 'steady', label: t('welcome.pace.steady'), sub: t('welcome.pace.best') },
              { value: 'faster', label: t('welcome.pace.faster') },
            ]}
          />
          <Text style={st.note}>{t('welcome.safeNote')}</Text>
        </QuestionBox>
      )}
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
  const items = ['energy', 'workouts', 'pace', 'foods'] as const;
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

function PlanPage({ answers, createdAt, viewing, onChange }: { answers: Answers; createdAt: number; viewing: boolean; onChange: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const energy = useEnergy();
  const weightUnit = useApp(s => s.settings.weightUnit);
  const loc = deviceLocale();
  const profile = toProfile(answers, createdAt);
  if (!profile) return null;
  const plan = makePlan(profile);
  const w = (kg: number) => `${kgTo(kg, weightUnit)} ${weightUnit}`;
  const date = (ms: number) => new Date(ms).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const month = (ms: number) => new Date(ms).toLocaleDateString(loc, { month: 'long' });

  const headline =
    plan.goalDate && profile.goalKg !== undefined
      ? t('welcome.plan.reach', { w: w(profile.goalKg), date: date(plan.goalDate) })
      : t(`welcome.plan.goalLine.${profile.goal}`);

  const apply = () => {
    const s = useApp.getState();
    s.setProfile(profile);
    s.setSetting('calorieGoal', plan.kcal);
    s.setSetting('proteinGoal', plan.proteinG);
    s.setSetting('stepGoal', plan.steps);
    s.setSetting('welcome', 'done');
    // A starter workout plan that fits the answers, unless it's already there.
    const key = starterPlanKey(profile);
    const tpl = PLAN_TEMPLATES.find(x => x.key === key);
    const have = tpl && s.plans.find(p => p.name === tpl.name);
    const planId = have ? have.id : s.addPlanFromTemplate(key);
    if (planId && s.currentPlan?.planId !== planId) s.setCurrentPlan(planId, 0);
    // Save today's weight too, so Progress can show the journey from day one.
    if (!s.bodyWeight.some(b => b.date === dayKey())) s.logBodyWeight(profile.weightKg);
    toast(t('welcome.plan.saved'));
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <>
      <ScrollView contentContainerStyle={st.scroll}>
        <View style={st.inner}>
          <Title title={viewing ? t('welcome.plan.yours') : t('welcome.plan.ready')} sub={plan.goalDate ? t('welcome.plan.follow') : undefined} />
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
          <Text style={st.note}>{t('welcome.plan.estimate')}</Text>
        </View>
      </ScrollView>
      <View style={[st.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        {viewing ? (
          <>
            <Button title={t('common.done')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={st.bigBtn} />
            <Button variant="ghost" title={t('welcome.plan.change')} onPress={onChange} />
          </>
        ) : (
          <Button title={t('welcome.plan.go')} onPress={apply} style={st.bigBtn} />
        )}
      </View>
    </>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.sm },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(15,17,21,0.5)', alignItems: 'center', justifyContent: 'center' },
  bars: { flex: 1, flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  skip: { minHeight: 44, minWidth: 44, paddingHorizontal: space.sm, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: colors.text, fontSize: font.body, fontWeight: '600', ...photoTextShadow },
  scroll: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  inner: { width: '100%', maxWidth, alignSelf: 'center' },
  h1: { color: colors.text, fontSize: 30, fontWeight: '800', ...photoTextShadow },
  lead: { color: colors.onPhoto, fontSize: font.title, lineHeight: 24, marginTop: space.sm, ...photoTextShadow },
  note: { color: colors.onPhoto, fontSize: font.small + 1, lineHeight: 20, marginBottom: space.sm, ...photoTextShadow },
  grid: { flexDirection: 'row', gap: space.md, flexWrap: 'wrap' },
  bottom: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm, width: '100%', maxWidth: maxWidth + space.lg * 2, alignSelf: 'center' },
  bigBtn: { minHeight: 56, borderRadius: radius.xl },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)' },
  headline: { color: '#ffb088', fontSize: 24, fontWeight: '800' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.md },
  tile: { flexBasis: '46%', flexGrow: 1, backgroundColor: colors.glass, borderColor: colors.glassLine, borderWidth: 1, borderRadius: radius.xl, padding: space.md },
  tileBig: { color: colors.text, fontSize: 22, fontWeight: '800' },
  tileSmall: { color: colors.onPhoto, fontSize: font.small, marginTop: 2 },
});
