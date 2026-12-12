// MAKE MY WORKOUT PLAN: where you train, what you have at home, which days, how long and how
// often you train now. Then a plan made for your goal, with a short "why" so it never feels random.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Chips } from '@/components/Choice';
import { PhotoCard, PhotoGrid, PhotoTile, planPageStyles, QTitle, QuestionPage, Thumb } from '@/components/PlanPhotos';
import { Button, toast } from '@/components/ui';
import { useEnergy, useExName } from '@/lib/names';
import { kgTo, uid } from '@/lib/util';
import { STEP_GOAL } from '@/plan/planMath';
import type { PlanPhoto } from '@/plan/photos';
import { buildWorkoutPlan, defaultWeekdays, weekdayName, type PlanWords } from '@/plan/workoutPlan';
import type { HomeKit, Profile, TrainLevel, TrainWhere, WorkoutAnswers } from '@/store/types';
import { findExercise, useApp } from '@/store/useApp';
import { colors, font, photoTextShadow, radius, space } from '@/theme';
import { deviceLocale } from '@/i18n';

const WHERE: { v: TrainWhere; photo: PlanPhoto }[] = [
  { v: 'gym', photo: 'gym' },
  { v: 'home', photo: 'home' },
  { v: 'outside', photo: 'outside' },
];
const KIT: { v: HomeKit; photo: PlanPhoto }[] = [
  { v: 'none', photo: 'bodyweight' },
  { v: 'dumbbells', photo: 'dumbbells' },
  { v: 'bands', photo: 'bands' },
  { v: 'kettlebell', photo: 'kettlebell' },
  { v: 'pullup', photo: 'pullup' },
  { v: 'bench', photo: 'bench' },
  { v: 'rope', photo: 'rope' },
  { v: 'cardio', photo: 'treadmill' },
];

type Draft = Partial<WorkoutAnswers> & { where: TrainWhere[]; kit: HomeKit[]; weekdays: number[] };

function firstAnswers(profile: Profile | null, made?: WorkoutAnswers): Draft {
  if (made) return { ...made };
  const place = profile?.place;
  return {
    where: place === 'gym' ? ['gym'] : place === 'outside' ? ['outside'] : place ? ['home'] : [],
    kit: place === 'homeWeights' ? ['dumbbells'] : place === 'homeNone' ? ['none'] : [],
    weekdays: defaultWeekdays(profile?.days),
    minutes: profile?.minutes && [20, 30, 45, 60].includes(profile.minutes) ? profile.minutes : 45,
  };
}

export default function WorkoutSetup() {
  const { t } = useTranslation();
  const energy = useEnergy();
  const exName = useExName();
  const profile = useApp(s => s.profile);
  const made = useApp(s => s.plans.find(p => p.made)?.made);
  const weightUnit = useApp(s => s.settings.weightUnit);
  const [a, setA] = useState<Draft>(() => firstAnswers(profile, made));
  const [step, setStep] = useState(0); // 0 where, 1 kit, 2 when, 3 result
  const [planId] = useState(uid);
  const home = a.where.includes('home');
  const total = home ? 3 : 2;
  const shown = step === 0 ? 1 : step === 1 ? 2 : total;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/plans'));
  const back = () => {
    if (step === 0) return leave();
    if (step === 2 && !home) return setStep(0);
    setStep(step - 1);
  };
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);

  if (step === 0) {
    return (
      <QuestionPage
        step={shown}
        of={total}
        title={t('planMaker.whereQ')}
        sub={t('planMaker.whereSub')}
        onBack={back}
        buttons={<Button title={t('planMaker.next')} style={planPageStyles.bigBtn} onPress={() => (a.where.length ? setStep(home ? 1 : 2) : toast(t('planMaker.pickWhere')))} />}>
        {WHERE.map(w => (
          <PhotoCard
            key={w.v}
            photo={w.photo}
            label={t(`planMaker.where.${w.v}`)}
            sub={t(`planMaker.whereHint.${w.v}`)}
            selected={a.where.includes(w.v)}
            onPress={() => setA(x => ({ ...x, where: toggle(x.where, w.v) }))}
          />
        ))}
      </QuestionPage>
    );
  }

  if (step === 1) {
    return (
      <QuestionPage
        step={shown}
        of={total}
        title={t('planMaker.kitQ')}
        sub={t('planMaker.kitSub')}
        onBack={back}
        buttons={<Button title={t('planMaker.next')} style={planPageStyles.bigBtn} onPress={() => setStep(2)} />}>
        <PhotoGrid cols={2}>
          {KIT.map(k => (
            <PhotoTile
              key={k.v}
              photo={k.photo}
              label={t(`planMaker.kit.${k.v}`)}
              selected={a.kit.includes(k.v)}
              onPress={() =>
                setA(x => ({
                  ...x,
                  // "Nothing, just me" and real equipment don't go together.
                  kit: k.v === 'none' ? (x.kit.includes('none') ? [] : ['none']) : toggle(x.kit.filter(v => v !== 'none'), k.v),
                }))
              }
            />
          ))}
        </PhotoGrid>
      </QuestionPage>
    );
  }

  if (step === 2) {
    const next = () => {
      if (!a.weekdays.length) return toast(t('planMaker.pickDay'));
      if (!a.level) return toast(t('welcome.answerAll'));
      setStep(3);
    };
    return (
      <QuestionPage step={shown} of={total} title={t('planMaker.whenQ')} onBack={back} buttons={<Button title={t('planMaker.makeWorkout')} style={planPageStyles.bigBtn} onPress={next} />}>
        <QTitle>{t('planMaker.daysQ')}</QTitle>
        <View style={st.days}>
          {[0, 1, 2, 3, 4, 5, 6].map(d => {
            const on = a.weekdays.includes(d);
            return (
              <Text
                key={d}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={weekdayName(d, 'long')}
                onPress={() => setA(x => ({ ...x, weekdays: toggle(x.weekdays, d).sort((p, q) => p - q) }))}
                style={[st.day, on && st.dayOn]}>
                {weekdayName(d)}
              </Text>
            );
          })}
        </View>
        <Text style={planPageStyles.note}>{t('planMaker.daysCount', { count: a.weekdays.length })}</Text>
        <QTitle>{t('planMaker.minutesQ')}</QTitle>
        <Chips<number>
          value={a.minutes}
          onChange={v => setA(x => ({ ...x, minutes: v }))}
          options={[20, 30, 45].map(n => ({ value: n, label: t('planMaker.min', { n }) })).concat([{ value: 60, label: t('planMaker.hour') }])}
        />
        <QTitle>{t('planMaker.levelQ')}</QTitle>
        <View style={{ gap: space.sm }}>
          {(['new', 'some', 'often'] as TrainLevel[]).map(l => (
            <Chips<TrainLevel> key={l} value={a.level} onChange={v => setA(x => ({ ...x, level: v }))} options={[{ value: l, label: t(`planMaker.level.${l}`) }]} />
          ))}
        </View>
      </QuestionPage>
    );
  }

  // ---------- The plan ----------
  const answers: WorkoutAnswers = { where: a.where, kit: home ? a.kit : [], weekdays: a.weekdays, minutes: a.minutes ?? 45, level: a.level ?? 'new' };
  const goal = profile?.goal ?? 'fit';
  const words: PlanWords = {
    planName: t('planMaker.planName'),
    strengthPlus: cardio => t('planMaker.strengthPlus', { cardio }),
    cardioDay: t('planMaker.cardioDay'),
    fullBody: letter => t('planMaker.fullBody', { letter }),
    upper: t('planMaker.upper'),
    lower: t('planMaker.lower'),
    cardioWord: name => t('planMaker.cardioWord', { returnObjects: true })[name] ?? name.toLowerCase(),
  };
  let n = 0;
  const { plan, cardioPct } = buildWorkoutPlan(answers, goal, words, () => `${planId}-${n++}`);
  const losing = profile && profile.goalKg !== undefined && profile.goalKg < profile.weightKg;
  const whyTitle =
    goal === 'lose'
      ? losing
        ? t('planMaker.why.lose', { kg: `${kgTo(profile!.weightKg - profile!.goalKg!, weightUnit)} ${weightUnit}` })
        : t('planMaker.why.loseNoKg')
      : t(`planMaker.why.${goal}`);
  const whereText = answers.where.map(w => t(`planMaker.where.${w}`).toLowerCase()).join(', ');

  const save = () => {
    const before = useApp.getState().settings.calorieGoal;
    useApp.getState().saveMadePlan({ ...plan, id: planId, made: { ...answers, goal, cardioPct } });
    // The food goal counts these workouts, so it may change: say so.
    const after = useApp.getState().settings.calorieGoal;
    toast(after !== before ? t('planMaker.workoutSavedFood', { food: energy.fmt(after) }) : t('planMaker.workoutSaved'));
    router.replace('/(tabs)/plans');
  };

  return (
    <QuestionPage
      title={t('planMaker.workoutTitle')}
      sub={`${t('planMaker.workoutSub', { days: t('planMaker.daysCount', { count: answers.weekdays.length }), min: answers.minutes })} · ${whereText}`}
      onBack={() => setStep(2)}
      buttons={
        <>
          <Button title={t('planMaker.saveWorkout')} style={planPageStyles.bigBtn} onPress={save} />
          <Button variant="ghost" title={t('planMaker.changeSomething')} onPress={() => setStep(0)} />
        </>
      }>
      <View style={[st.box, { flexDirection: 'row', gap: space.md }]}>
        <Thumb photo={goal === 'muscle' ? 'arm' : 'outside'} size={52} rounded={12} />
        <View style={{ flex: 1 }}>
          <Text style={st.boxTitle}>{whyTitle}</Text>
          <Text style={st.boxText}>{t(`planMaker.whyText.${goal}`)}</Text>
        </View>
      </View>
      <View style={st.box}>
        {cardioPct > 0 && (
          <>
            <View style={st.split} accessibilityLabel={`${t('planMaker.cardioPct', { n: cardioPct })}, ${t('planMaker.strengthPct', { n: 100 - cardioPct })}`}>
              <View style={[st.splitBar, { flex: cardioPct, backgroundColor: CARDIO }]} />
              <View style={[st.splitBar, { flex: 100 - cardioPct, backgroundColor: STRENGTH }]} />
            </View>
            <View style={[st.row, { justifyContent: 'space-between', marginBottom: space.sm }]}>
              <Text style={[st.splitText, { color: CARDIO }]}>{t('planMaker.cardioPct', { n: cardioPct })}</Text>
              <Text style={[st.splitText, { color: STRENGTH }]}>{t('planMaker.strengthPct', { n: 100 - cardioPct })}</Text>
            </View>
          </>
        )}
        {plan.days.map((d, i) => {
          const isCardio = d.name === words.cardioDay;
          const custom = useApp.getState().customExercises;
          return (
            <View key={d.id} style={[st.row, { alignItems: 'flex-start', paddingVertical: 6 }]}>
              <Text style={st.dayName}>{weekdayName(answers.weekdays[i])}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[st.planDay, { color: isCardio ? CARDIO : STRENGTH }]}>{d.name}</Text>
                <Text style={st.boxText}>
                  {d.items
                    .map(it => {
                      const ex = findExercise(it.exerciseId, custom);
                      return ex.kind === 'cardio' ? `${exName(ex)} ${it.reps} min` : exName(ex);
                    })
                    .join(' · ')}
                </Text>
              </View>
            </View>
          );
        })}
        <Text style={[st.boxText, st.restLine]}>{t('planMaker.otherDaysRest', { steps: STEP_GOAL.toLocaleString(deviceLocale()) })}</Text>
      </View>
      {answers.level === 'new' && <Text style={planPageStyles.note}>{t('planMaker.easyStart')}</Text>}
    </QuestionPage>
  );
}

const CARDIO = '#7fd1ff';
const STRENGTH = '#ffb088';

const st = StyleSheet.create({
  days: { flexDirection: 'row', gap: 5, marginBottom: space.xs },
  day: {
    flex: 1,
    textAlign: 'center',
    textAlignVertical: 'center',
    lineHeight: 44,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(15,17,21,0.5)',
    color: colors.text,
    fontWeight: '700',
    fontSize: font.small,
    overflow: 'hidden',
  },
  dayOn: { borderColor: colors.accent, borderWidth: 2, backgroundColor: 'rgba(255,122,61,0.3)' },
  box: { backgroundColor: colors.glass, borderColor: colors.glassLine, borderWidth: 1, borderRadius: radius.xl, padding: space.lg, marginBottom: space.md },
  boxTitle: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  boxText: { color: colors.text2, fontSize: font.small, lineHeight: 19, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  split: { flexDirection: 'row', gap: 3, height: 10, marginBottom: 6 },
  splitBar: { height: 10, borderRadius: 5 },
  splitText: { fontSize: font.small, fontWeight: '700' },
  dayName: { width: 40, color: colors.text, fontWeight: '800', fontSize: font.body, paddingTop: 1, ...photoTextShadow },
  planDay: { fontSize: font.body, fontWeight: '800' },
  restLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: space.sm, marginTop: space.xs },
});
