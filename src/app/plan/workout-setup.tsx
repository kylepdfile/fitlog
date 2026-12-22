// MAKE MY WORKOUT PLAN: where you train, what you have at home, which days, how long and how
// often you train now. Then a plan made for your goal, with a short "why" so it never feels random.
// (New users answer these inside the welcome questions; this screen changes the workout plan later.)
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { planPageStyles, QuestionPage, Thumb } from '@/components/PlanPhotos';
import { KitGrid, WhenQuestions, WhereCards } from '@/components/PlanQuestions';
import { usePlanWords, WorkoutWeek } from '@/components/PlanSummary';
import { Button, toast } from '@/components/ui';
import { useEnergy } from '@/lib/names';
import { kgTo, uid } from '@/lib/util';
import { workoutAnswersOf, workoutDraftFrom, type WorkoutDraft } from '@/plan/onboarding';
import { buildWorkoutPlan } from '@/plan/workoutPlan';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';

export default function WorkoutSetup() {
  const { t } = useTranslation();
  const energy = useEnergy();
  const words = usePlanWords();
  const profile = useApp(s => s.profile);
  const made = useApp(s => s.plans.find(p => p.made)?.made);
  const weightUnit = useApp(s => s.settings.weightUnit);
  const [a, setA] = useState<WorkoutDraft>(() => workoutDraftFrom(profile, made));
  const [step, setStep] = useState(0); // 0 where, 1 kit, 2 when, 3 result
  const [planId] = useState(uid);
  const home = a.where.includes('home');
  const total = home ? 3 : 2;
  const shown = step === 0 ? 1 : step === 1 ? 2 : total;
  const set = (patch: Partial<WorkoutDraft>) => setA(x => ({ ...x, ...patch }));

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/plans'));
  const back = () => {
    if (step === 0) return leave();
    if (step === 2 && !home) return setStep(0);
    setStep(step - 1);
  };

  if (step === 0) {
    return (
      <QuestionPage
        step={shown}
        of={total}
        title={t('planMaker.whereQ')}
        sub={t('planMaker.whereSub')}
        onBack={back}
        buttons={<Button title={t('planMaker.next')} style={planPageStyles.bigBtn} onPress={() => (a.where.length ? setStep(home ? 1 : 2) : toast(t('planMaker.pickWhere')))} />}>
        <WhereCards where={a.where} onChange={where => set({ where })} />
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
        <KitGrid kit={a.kit} onChange={kit => set({ kit })} />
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
        <WhenQuestions draft={a} onChange={set} />
      </QuestionPage>
    );
  }

  // ---------- The plan ----------
  const answers = workoutAnswersOf(a);
  const goal = profile?.goal ?? 'fit';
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

  // Saved, then to the week (or straight to changing the workouts yourself).
  const save = (thenEdit = false) => {
    const before = useApp.getState().settings.calorieGoal;
    useApp.getState().saveMadePlan({ ...plan, id: planId, made: { ...answers, goal, cardioPct } });
    // The food goal counts these workouts, so it may change: say so.
    const after = useApp.getState().settings.calorieGoal;
    toast(after !== before ? t('planMaker.workoutSavedFood', { food: energy.fmt(after) }) : t('planMaker.workoutSaved'));
    router.replace('/(tabs)/plans');
    if (thenEdit) router.push({ pathname: '/plan/[id]', params: { id: planId } });
  };

  return (
    <QuestionPage
      title={t('planMaker.workoutTitle')}
      sub={`${t('planMaker.workoutSub', { days: t('planMaker.daysCount', { count: answers.weekdays.length }), min: answers.minutes })} · ${whereText}`}
      onBack={() => setStep(2)}
      buttons={
        <>
          <Button title={t('planMaker.saveWorkout')} style={planPageStyles.bigBtn} onPress={() => save()} />
          <Button variant="ghost" icon="edit" title={t('planMaker.saveAndEdit')} onPress={() => save(true)} />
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
      <WorkoutWeek plan={plan} cardioPct={cardioPct} />
      {answers.level === 'new' && <Text style={planPageStyles.note}>{t('planMaker.easyStart')}</Text>}
    </QuestionPage>
  );
}

const st = StyleSheet.create({
  box: { backgroundColor: colors.glass, borderColor: colors.glassLine, borderWidth: 1, borderRadius: radius.xl, padding: space.lg, marginBottom: space.md },
  boxTitle: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  boxText: { color: colors.text2, fontSize: font.small, lineHeight: 19, marginTop: 2 },
});
