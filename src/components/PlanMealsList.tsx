// The meals from the meal plan for one day, with a photo each, "I ate it" (today only) and "Swap".
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dayKey } from '@/lib/util';
import { useEnergy } from '@/lib/names';
import { ideaPhoto, mealItemsText, mealToFoods, swapMeal } from '@/plan/mealPlan';
import { dayLog, useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';
import { Thumb } from './PlanPhotos';
import { toast } from './ui';

export function PlanMealsList({ day, isToday }: { day: number; isToday: boolean }) {
  const { t } = useTranslation();
  const energy = useEnergy();
  const plan = useApp(s => s.mealPlan);
  const days = useApp(s => s.days);
  if (!plan) return null;
  const meals = plan.days[day] ?? [];
  const today = dayKey();
  const eaten = new Set(dayLog(days, today).food.map(f => f.planMeal).filter(Boolean));
  const ideaName = (id: string) => t('planMaker.idea', { returnObjects: true })[id] ?? id;

  const ate = (i: number) => {
    useApp.getState().addFoods(mealToFoods(meals[i], `${today}#${i}`));
    toast(t('plans.ateAdded'));
  };
  const swap = (i: number) => {
    // Meals already eaten today stay as they are; the others make the day add up again.
    const done = new Set(isToday ? meals.map((_, k) => k).filter(k => eaten.has(`${today}#${k}`)) : []);
    const next = swapMeal(plan, day, i, done);
    if (!next) return toast(t('plans.noSwap'));
    useApp.getState().replacePlanDay(day, next);
  };

  return (
    <View>
      {meals.map((m, i) => {
        const done = isToday && eaten.has(`${today}#${i}`);
        const name = ideaName(m.idea);
        return (
          <View key={i} style={st.row}>
            <Thumb photo={ideaPhoto(m.idea)} size={44} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.slot}>{t(`today.meals.${m.slot}`)}</Text>
              <Text style={st.name} numberOfLines={2}>
                {name}
              </Text>
              <Text style={st.items} numberOfLines={2}>
                {mealItemsText(m)}
              </Text>
              <Text style={st.muted}>{energy.fmt(m.kcal)}</Text>
            </View>
            {!done && (
              <Pressable accessibilityRole="button" accessibilityLabel={t('plans.swapLabel', { name })} onPress={() => swap(i)} style={st.ghost} hitSlop={4}>
                <Text style={st.ghostText}>{t('plans.swap')}</Text>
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
