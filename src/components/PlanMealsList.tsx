// The meals from the meal plan for one day, with a photo each, "I ate it" (today only) and "Change"
// (opens the meal editor). Above them: the day against the food and protein goals, and the coach's tip
// for the day (more protein, or meals that fit the goal again).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dayKey } from '@/lib/util';
import { useEnergy } from '@/lib/names';
import { mealNameKey } from '@/plan/mealNames';
import { dayChecks, fitOtherMeals, ideaPhoto, itemInfo, mealItemsText, mealToFoods } from '@/plan/mealPlan';
import type { PlanMeal } from '@/store/types';
import { dayLog, useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';
import { CoachTip } from './CoachTip';
import { DayBar } from './DayCheck';
import { MealEditor } from './MealEditor';
import { Thumb } from './PlanPhotos';
import { Tag, toast } from './ui';

export function PlanMealsList({ day, isToday }: { day: number; isToday: boolean }) {
  const { t } = useTranslation();
  const energy = useEnergy();
  const plan = useApp(s => s.mealPlan);
  const days = useApp(s => s.days);
  const proteinGoal = useApp(s => s.settings.proteinGoal);
  const [editing, setEditing] = useState<number | null>(null);
  if (!plan) return null;
  const meals = plan.days[day] ?? [];
  const today = dayKey();
  const eaten = new Set(dayLog(days, today).food.map(f => f.planMeal).filter(Boolean));
  const ideaName = (m: Pick<PlanMeal, 'idea' | 'items' | 'name'>) => m.name ?? t('planMaker.idea', { returnObjects: true })[mealNameKey(m)] ?? m.idea;
  // A meal of one food someone (or the coach) added is called by that food: "Greek yoghurt", not "My own meal".
  const mealTitle = (m: (typeof meals)[number]) => (m.idea === 'own' && !m.name && m.items.length === 1 ? itemInfo(m.items[0]).name : ideaName(m));

  const ate = (i: number) => {
    useApp.getState().addFoods(mealToFoods(meals[i], `${today}#${i}`));
    toast(t('plans.ateAdded'));
  };
  // Meals already eaten today stay exactly as they are.
  const done = new Set(isToday ? meals.map((_, k) => k).filter(k => eaten.has(`${today}#${k}`)) : []);
  const fit = () => {
    const next = fitOtherMeals(plan, meals, done);
    useApp.getState().replacePlanDay(day, next);
    const off = dayChecks(next, plan.kcal, 0).some(c => c.kind === 'over' || c.kind === 'under');
    toast(t(off ? 'mealEdit.fitCant' : 'mealEdit.fitDone'));
  };

  return (
    <View>
      <DayBar meals={meals} goal={plan.kcal} proteinGoal={proteinGoal} />
      <CoachTip
        meals={meals}
        goal={plan.kcal}
        proteinGoal={proteinGoal}
        own={!!plan.own}
        answers={plan.answers}
        keep={done}
        onChange={next => useApp.getState().replacePlanDay(day, next)}
        onFit={plan.own ? undefined : fit}
      />
      {editing !== null && <MealEditor day={day} index={editing} eaten={done} onClose={() => setEditing(null)} />}
      {meals.map((m, i) => {
        const done = isToday && eaten.has(`${today}#${i}`);
        const name = mealTitle(m);
        return (
          <View key={i} style={st.row}>
            <Thumb photo={ideaPhoto(m.idea)} size={44} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.slot}>{t(`today.meals.${m.slot}`)}</Text>
              <Text style={st.name} numberOfLines={2}>
                {name}
              </Text>
              {m.custom && (
                <View style={{ alignSelf: 'flex-start', marginVertical: 2 }}>
                  <Tag accent>{t('mealEdit.yourWay')}</Tag>
                </View>
              )}
              <Text style={st.items} numberOfLines={2}>
                {mealItemsText(m)}
              </Text>
              <Text style={st.muted}>{t('mealEdit.kcalProtein', { food: energy.fmt(m.kcal), g: m.protein })}</Text>
            </View>
            {!done && (
              <Pressable accessibilityRole="button" accessibilityLabel={t('plans.changeLabel', { name })} onPress={() => setEditing(i)} style={st.ghost} hitSlop={4}>
                <Text style={st.ghostText}>{t('plans.change')}</Text>
              </Pressable>
            )}
            {isToday &&
              (done ? (
                <Text style={[st.ghostText, { color: colors.good }]}>✓ {t('plans.eaten')}</Text>
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel={t('plans.ateLabel', { name })} onPress={() => ate(i)} style={st.ate} hitSlop={4}>
                  <Text style={st.ateText}>{t('plans.ateIt')}</Text>
                </Pressable>
              ))}
          </View>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6 },
  slot: { color: '#ffb088', fontSize: 12, fontWeight: '700' },
  name: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.text2, fontSize: font.small },
  items: { color: colors.text2, fontSize: 12 },
  ghost: { minHeight: 36, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', justifyContent: 'center' },
  ghostText: { color: colors.text, fontWeight: '700', fontSize: font.small },
  ate: { minHeight: 36, paddingHorizontal: 10, borderRadius: radius.md, backgroundColor: colors.accent, justifyContent: 'center' },
  ateText: { color: colors.accentInk, fontWeight: '800', fontSize: font.small },
});
