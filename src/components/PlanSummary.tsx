// A made plan at a glance, shared by the welcome's "Your plan" page and the Plans questions:
// the workout week (which day does what) and the meals, day by day, against the food goal.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { deviceLocale } from '@/i18n';
import { useEnergy, useExName } from '@/lib/names';
import { mealNameKey } from '@/plan/mealNames';
import { dayTotals, ideaPhoto, mealItemsText } from '@/plan/mealPlan';
import { STEP_GOAL } from '@/plan/planMath';
import { weekdayName, weekdayOf, type PlanWords } from '@/plan/workoutPlan';
import type { MealPlan, Plan, PlanMeal } from '@/store/types';
import { findExercise, useApp } from '@/store/useApp';
import { colors, font, photoTextShadow, radius, space } from '@/theme';
import { planPageStyles, Thumb } from './PlanPhotos';

export const CARDIO = '#7fd1ff';
export const STRENGTH = '#ffb088';

/** The words a made workout plan uses ("Strength + walk", "Upper body"…), in the app's language. */
export function usePlanWords(): PlanWords {
  const { t } = useTranslation();
  return {
    planName: t('planMaker.planName'),
    strengthPlus: cardio => t('planMaker.strengthPlus', { cardio }),
    cardioDay: t('planMaker.cardioDay'),
    fullBody: letter => t('planMaker.fullBody', { letter }),
    upper: t('planMaker.upper'),
    lower: t('planMaker.lower'),
    cardioWord: name => t('planMaker.cardioWord', { returnObjects: true })[name] ?? name.toLowerCase(),
  };
}

/** The training days, Monday first: each day's workout and its exercises, plus the cardio/strength mix. */
export function WorkoutWeek({ plan, cardioPct }: { plan: Pick<Plan, 'days' | 'schedule'>; cardioPct: number }) {
  const { t } = useTranslation();
  const exName = useExName();
  const custom = useApp(s => s.customExercises);
  const cardioDay = t('planMaker.cardioDay');
  const week = [0, 1, 2, 3, 4, 5, 6].flatMap(d => {
    const day = plan.days.find(x => x.id === plan.schedule?.[d]);
    return day ? [{ d, day }] : [];
  });
  return (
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
      {week.map(({ d, day }) => (
        <View key={day.id} style={[st.row, { alignItems: 'flex-start', paddingVertical: 6 }]}>
          <Text style={st.dayName}>{weekdayName(d)}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[st.planDay, { color: day.name === cardioDay ? CARDIO : STRENGTH }]}>{day.name}</Text>
            <Text style={st.boxText}>
              {day.items
                .map(it => {
                  const ex = findExercise(it.exerciseId, custom);
                  return ex.kind === 'cardio' ? `${exName(ex)} ${it.reps} min` : exName(ex);
                })
                .join(' · ')}
            </Text>
          </View>
        </View>
      ))}
      <Text style={[st.boxText, st.restLine]}>{t('planMaker.otherDaysRest', { steps: STEP_GOAL.toLocaleString(deviceLocale()) })}</Text>
    </View>
  );
}

/** The meal plan one day at a time (today first), with each meal's photo, foods and energy, and
 *  the day's total against the food goal. */
export function MealWeek({ plan, kcal }: { plan: MealPlan; kcal: number }) {
  const { t } = useTranslation();
  const energy = useEnergy();
  const [day, setDay] = useState(weekdayOf());
  const meals = plan.days[day] ?? [];
  const totals = dayTotals(meals);
  const ideaName = (m: Pick<PlanMeal, 'idea' | 'items' | 'name'>) => m.name ?? t('planMaker.idea', { returnObjects: true })[mealNameKey(m)] ?? m.idea;
  return (
    <>
      <View style={st.dayChips}>
        {[0, 1, 2, 3, 4, 5, 6].map(d => (
          <Pressable key={d} accessibilityRole="tab" accessibilityState={{ selected: d === day }} accessibilityLabel={weekdayName(d, 'long')} onPress={() => setDay(d)} style={[st.dayChip, d === day && st.dayChipOn]}>
            <Text style={st.dayChipText}>{weekdayName(d)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[st.box, { paddingVertical: space.sm }]}>
        {meals.map((m, i) => (
          <View key={i} style={st.mealRow}>
            <Thumb photo={ideaPhoto(m.idea)} size={48} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.slot}>{t(`today.meals.${m.slot}`)}</Text>
              <Text style={st.mealName}>{ideaName(m)}</Text>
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
      {Math.abs(totals.kcal - kcal) > kcal * 0.05 && <Text style={[planPageStyles.note, { color: STRENGTH }]}>{t('planMaker.dayOff', { food: energy.fmt(kcal) })}</Text>}
    </>
  );
}

const st = StyleSheet.create({
  box: { backgroundColor: colors.glass, borderColor: colors.glassLine, borderWidth: 1, borderRadius: radius.xl, padding: space.lg, marginBottom: space.md },
  boxText: { color: colors.text2, fontSize: font.small, lineHeight: 19, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  split: { flexDirection: 'row', gap: 3, height: 10, marginBottom: 6 },
  splitBar: { height: 10, borderRadius: 5 },
  splitText: { fontSize: font.small, fontWeight: '700' },
  dayName: { width: 40, color: colors.text, fontWeight: '800', fontSize: font.body, paddingTop: 1, ...photoTextShadow },
  planDay: { fontSize: font.body, fontWeight: '800' },
  restLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: space.sm, marginTop: space.xs },
  dayChips: { flexDirection: 'row', gap: 5, marginBottom: space.md },
  dayChip: { flex: 1, minHeight: 40, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(15,17,21,0.55)', justifyContent: 'center' },
  dayChipOn: { borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft },
  dayChipText: { color: colors.text, fontWeight: '600', fontSize: font.small + 1, textAlign: 'center' },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 6 },
  slot: { color: STRENGTH, fontSize: 12, fontWeight: '700' },
  mealName: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  items: { color: colors.text2, fontSize: 12 },
  muted: { color: colors.text2, fontSize: font.small, lineHeight: 19 },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: space.xs, paddingTop: space.sm },
});
