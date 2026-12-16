// MAKE MY MEAL PLAN: tick the foods and meals you like (with real photos), say what you don't eat
// and how you like to eat. Then 7 days of meals that add up to your daily food goal.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PhotoGrid, PhotoTile, planPageStyles, QTitle, QuestionPage, Thumb } from '@/components/PlanPhotos';
import { Icon } from '@/components/Icon';
import { Button, toast } from '@/components/ui';
import { SOUTHERN_AFRICA } from '@/food/common';
import { deviceRegion } from '@/food/region';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { kgTo } from '@/lib/util';
import { buildMealPlan, dayTotals, FOOD_LIKES, ideaPhoto, mealItemsText, MEAL_LIKES } from '@/plan/mealPlan';
import { makePlan } from '@/plan/planMath';
import type { PlanPhoto } from '@/plan/photos';
import { weekdayName, weekdayOf } from '@/plan/workoutPlan';
import type { EatPattern, FoodAvoid, MealAnswers } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';

const AVOID: FoodAvoid[] = ['vegetarian', 'noPork', 'noFish', 'noDairy', 'halal'];
const PATTERNS: { v: EatPattern; photo: PlanPhoto }[] = [
  { v: 'three', photo: 'plate' },
  { v: 'snacks', photo: 'snack' },
  { v: 'five', photo: 'smallmeal' },
];

export default function MealSetup() {
  const { t } = useTranslation();
  const energy = useEnergy();
  const saved = useApp(s => s.mealPlan?.answers);
  const kcal = useApp(s => s.settings.calorieGoal);
  const profile = useApp(s => s.profile);
  const weightUnit = useApp(s => s.settings.weightUnit);
  const [a, setA] = useState<MealAnswers>(() => ({ ...(saved ?? { foods: [], meals: [], avoid: [], pattern: 'snacks' }), region: deviceRegion() }));
  // Pap is an everyday food in southern Africa only; elsewhere it isn't offered (unless picked before).
  const foodLikes = FOOD_LIKES.filter(f => f.v !== 'pap' || !a.region || SOUTHERN_AFRICA.has(a.region) || a.foods.includes('pap'));
  const [step, setStep] = useState(0); // 0 foods, 1 meals, 2 last bit, 3 result
  const [day, setDay] = useState(weekdayOf());
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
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
        <PhotoGrid cols={3}>
          {foodLikes.map(f => (
            <PhotoTile key={f.v} photo={f.photo} height={100} label={t(`planMaker.foods.${f.v}`)} selected={a.foods.includes(f.v)} onPress={() => setA(x => ({ ...x, foods: toggle(x.foods, f.v) }))} />
          ))}
        </PhotoGrid>
      </QuestionPage>
    );
  }

  if (step === 1) {
    return (
      <QuestionPage step={2} of={3} title={t('planMaker.mealsQ')} sub={t('planMaker.mealsSub')} onBack={back} buttons={<Button title={t('planMaker.next')} style={planPageStyles.bigBtn} onPress={() => setStep(2)} />}>
        <PhotoGrid cols={3}>
          {MEAL_LIKES.map(m => (
            <PhotoTile key={m.v} photo={m.photo} height={118} label={t(`planMaker.mealLikes.${m.v}`)} selected={a.meals.includes(m.v)} onPress={() => setA(x => ({ ...x, meals: toggle(x.meals, m.v) }))} />
          ))}
        </PhotoGrid>
      </QuestionPage>
    );
  }

  if (step === 2) {
    return (
      <QuestionPage step={3} of={3} title={t('planMaker.lastQ')} onBack={back} buttons={<Button title={t('planMaker.makeMeal')} style={planPageStyles.bigBtn} onPress={() => setStep(3)} />}>
        <QTitle>{t('planMaker.avoidQ')}</QTitle>
        <View style={st.chips}>
          <Chip label={t('planMaker.avoidNone')} on={!a.avoid.length} onPress={() => setA(x => ({ ...x, avoid: [] }))} />
          {AVOID.map(v => (
            <Chip key={v} label={t(`planMaker.avoid.${v}`)} on={a.avoid.includes(v)} onPress={() => setA(x => ({ ...x, avoid: toggle(x.avoid, v) }))} />
          ))}
        </View>
        <QTitle>{t('planMaker.patternQ')}</QTitle>
        {PATTERNS.map(p => {
          const on = a.pattern === p.v;
          return (
            <Pressable
              key={p.v}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => setA(x => ({ ...x, pattern: p.v }))}
              style={({ pressed }) => [st.option, on && st.optionOn, pressed && { opacity: 0.88 }]}>
              <Thumb photo={p.photo} size={52} rounded={12} />
              <View style={{ flex: 1 }}>
                <Text style={st.optionTitle}>{t(`planMaker.pattern.${p.v}`)}</Text>
                <Text style={st.muted}>{t(`planMaker.patternHint.${p.v}`)}</Text>
              </View>
              {on && <Icon name="check" size={22} color={colors.accent} />}
            </Pressable>
          );
        })}
      </QuestionPage>
    );
  }

  // ---------- The plan ----------
  const plan = buildMealPlan(a, kcal);
  const meals = plan.days[day];
  const totals = dayTotals(meals);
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
          <Text style={st.optionTitle}>{t('planMaker.target', { food: energy.fmt(kcal) })}</Text>
          <Text style={st.muted}>{targetText}</Text>
        </View>
      </View>
      <View style={[st.chips, { flexWrap: 'nowrap', gap: 5 }]}>
        {[0, 1, 2, 3, 4, 5, 6].map(d => (
          <Pressable key={d} accessibilityRole="tab" accessibilityState={{ selected: d === day }} accessibilityLabel={weekdayName(d, 'long')} onPress={() => setDay(d)} style={[st.dayChip, d === day && st.chipOn]}>
            <Text style={st.chipText}>{weekdayName(d)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[st.box, { paddingVertical: space.sm }]}>
        {meals.map((m, i) => (
          <View key={i} style={st.mealRow}>
            <Thumb photo={ideaPhoto(m.idea)} size={48} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.slot}>{t(`today.meals.${m.slot}`)}</Text>
              <Text style={st.mealName}>{t('planMaker.idea', { returnObjects: true })[m.idea] ?? m.idea}</Text>
              <Text style={st.items} numberOfLines={2}>
                {mealItemsText(m)}
              </Text>
            </View>
            <Text style={st.muted}>{energy.fmt(m.kcal)}</Text>
          </View>
        ))}
        <View style={[st.mealRow, st.totalRow]}>
          <Text style={[st.mealName, { flex: 1 }]}>{t('planMaker.total')}</Text>
          <Text style={st.mealName}>{t('planMaker.totalLine', { food: energy.fmt(totals.kcal), g: totals.protein })}</Text>
        </View>
      </View>
      {Math.abs(totals.kcal - kcal) > kcal * 0.05 && <Text style={[planPageStyles.note, { color: '#ffb088' }]}>{t('planMaker.dayOff', { food: energy.fmt(kcal) })}</Text>}
      <Text style={planPageStyles.note}>{t('planMaker.everyDay')}</Text>
    </QuestionPage>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={({ pressed }) => [st.chip, on && st.chipOn, pressed && { opacity: 0.85 }]}>
      <Text style={st.chipText}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  items: { color: colors.text2, fontSize: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  chip: { minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(15,17,21,0.55)', justifyContent: 'center' },
  chipOn: { borderColor: colors.accent, borderWidth: 2, backgroundColor: 'rgba(255,122,61,0.3)' },
  chipText: { color: colors.text, fontWeight: '600', fontSize: font.small + 1, textAlign: 'center' },
  dayChip: { flex: 1, minHeight: 40, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(15,17,21,0.55)', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.glassLine, backgroundColor: colors.glass, marginBottom: space.sm },
  optionOn: { borderColor: colors.accent, borderWidth: 2, backgroundColor: 'rgba(255,122,61,0.22)' },
  optionTitle: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  muted: { color: colors.text2, fontSize: font.small, lineHeight: 19 },
  box: { backgroundColor: colors.glass, borderColor: colors.glassLine, borderWidth: 1, borderRadius: radius.xl, padding: space.lg, marginBottom: space.md },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 6 },
  slot: { color: '#ffb088', fontSize: 12, fontWeight: '700' },
  mealName: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: space.xs, paddingTop: space.sm },
});
