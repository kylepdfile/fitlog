// MAKE MY MEAL PLAN: say your diet and what you don't eat, tick the foods and meals you like (with real
// photos), then how you like to eat. Then 7 days of meals that add up to your daily food goal.
// (New users answer these inside the welcome questions; this screen changes the meal plan later.)
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { planPageStyles, QTitle, QuestionPage, Thumb } from '@/components/PlanPhotos';
import { AvoidQuestions, FoodGrid, InControlNote, MealGrid, PatternChoices } from '@/components/PlanQuestions';
import { MealWeek } from '@/components/PlanSummary';
import { Button, toast } from '@/components/ui';
import { deviceRegion } from '@/food/region';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { kgTo } from '@/lib/util';
import { aimProtein } from '@/plan/coach';
import { buildMealPlan } from '@/plan/mealPlan';
import { withAvoid } from '@/plan/onboarding';
import { makePlan } from '@/plan/planMath';
import type { MealAnswers } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';

export default function MealSetup() {
  const { t } = useTranslation();
  const energy = useEnergy();
  const saved = useApp(s => s.mealPlan?.answers);
  const kcal = useApp(s => s.settings.calorieGoal);
  const proteinGoal = useApp(s => s.settings.proteinGoal);
  const profile = useApp(s => s.profile);
  const weightUnit = useApp(s => s.settings.weightUnit);
  const [a, setA] = useState<MealAnswers>(() => ({ ...(saved ?? { foods: [], meals: [], avoid: [], pattern: 'snacks' }), region: deviceRegion() }));
  const [step, setStep] = useState(0); // 0 foods, 1 meals, 2 how you eat, 3 result
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/plans'));
  const back = () => (step === 0 ? leave() : setStep(step - 1));

  if (step === 0) {
    return (
      <QuestionPage
        step={1}
        of={3}
        title={t('planMaker.foodsQ')}
        sub={t('planMaker.foodsSub')}
        onBack={back}
        buttons={<Button title={t('planMaker.next')} style={planPageStyles.bigBtn} onPress={() => (a.foods.length >= 3 ? setStep(1) : toast(t('planMaker.pickFoods')))} />}>
        <InControlNote />
        <AvoidQuestions avoid={a.avoid} onChange={avoid => setA(x => withAvoid(x, avoid))} />
        <QTitle>{t('planMaker.likeTitle')}</QTitle>
        <FoodGrid foods={a.foods} avoid={a.avoid} region={a.region} onChange={foods => setA(x => ({ ...x, foods }))} />
      </QuestionPage>
    );
  }

  if (step === 1) {
    return (
      <QuestionPage step={2} of={3} title={t('planMaker.mealsQ')} sub={t('planMaker.mealsSub')} onBack={back} buttons={<Button title={t('planMaker.next')} style={planPageStyles.bigBtn} onPress={() => setStep(2)} />}>
        <MealGrid meals={a.meals} onChange={meals => setA(x => ({ ...x, meals }))} />
      </QuestionPage>
    );
  }

  if (step === 2) {
    return (
      <QuestionPage step={3} of={3} title={t('planMaker.patternQ')} onBack={back} buttons={<Button title={t('planMaker.makeMeal')} style={planPageStyles.bigBtn} onPress={() => setStep(3)} />}>
        <PatternChoices pattern={a.pattern} onChange={pattern => setA(x => ({ ...x, pattern }))} />
      </QuestionPage>
    );
  }

  // ---------- The plan ----------
  const plan = aimProtein(buildMealPlan(a, kcal), proteinGoal);
  const goalDate = profile ? makePlan(profile).goalDate : undefined;
  const targetText =
    goalDate && profile?.goalKg !== undefined
      ? t('planMaker.targetTextGoal', {
          w: `${kgTo(profile.goalKg, weightUnit)} ${weightUnit}`,
          date: new Date(goalDate).toLocaleDateString(deviceLocale(), { day: 'numeric', month: 'long' }),
        })
      : t('planMaker.targetText');
  const save = () => {
    useApp.getState().saveMealPlan(plan);
    toast(t('planMaker.mealSaved'));
    router.replace('/(tabs)/plans');
  };

  return (
    <QuestionPage
      title={t('planMaker.mealTitle')}
      sub={t('planMaker.mealSub')}
      onBack={() => setStep(2)}
      buttons={
        <>
          <Button title={t('planMaker.saveMeal')} style={planPageStyles.bigBtn} onPress={save} />
          <Button variant="ghost" title={t('planMaker.changeSomething')} onPress={() => setStep(0)} />
        </>
      }>
      <View style={[st.box, { flexDirection: 'row', gap: space.md, alignItems: 'center' }]}>
        <Thumb photo="plate" size={52} rounded={12} />
        <View style={{ flex: 1 }}>
          <Text style={st.title}>{t('planMaker.target', { food: energy.fmt(kcal) })}</Text>
          <Text style={st.muted}>{targetText}</Text>
        </View>
      </View>
      <MealWeek plan={plan} kcal={kcal} />
      <Text style={planPageStyles.note}>{t('planMaker.everyDay')}</Text>
    </QuestionPage>
  );
}

const st = StyleSheet.create({
  box: { backgroundColor: colors.glass, borderColor: colors.glassLine, borderWidth: 1, borderRadius: radius.xl, padding: space.lg, marginBottom: space.md },
  title: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  muted: { color: colors.text2, fontSize: font.small, lineHeight: 19 },
});
