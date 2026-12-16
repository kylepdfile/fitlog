// A day of the meal plan against the food goal: a bar, and warnings when it's too much, too little,
// low on protein, or one meal is very big or small. Used on the meal list and in the meal editor.
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useEnergy } from '@/lib/names';
import { DAY_OFF, dayChecks, dayTotals, type DayCheck } from '@/plan/mealPlan';
import type { PlanMeal } from '@/store/types';
import { colors, font, radius, space } from '@/theme';
import { Icon } from './Icon';
import { Button } from './ui';

export function DayBar({ meals, goal, proteinGoal }: { meals: PlanMeal[]; goal: number; proteinGoal: number }) {
  const { t } = useTranslation();
  const energy = useEnergy();
  const { kcal, protein } = dayTotals(meals);
  const pct = goal > 0 ? Math.min(100, (kcal / goal) * 100) : 0;
  const color = kcal > goal * (1 + DAY_OFF) ? colors.critical : kcal < goal * (1 - DAY_OFF) ? colors.warn : colors.good;
  const food = t('mealEdit.dayFood', { food: energy.fmt(kcal), goal: energy.fmt(goal) });
  return (
    <View style={{ marginBottom: space.xs }}>
      <View style={st.nums}>
        <Text style={st.numText}>{food}</Text>
        {proteinGoal > 0 && <Text style={st.numText}>{t('mealEdit.dayProtein', { g: protein, goal: proteinGoal })}</Text>}
      </View>
      <View style={st.track} accessibilityRole="progressbar" accessibilityLabel={food} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
        <View style={[st.fill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

/** The warnings for a day (or one meal in it). With `showOk`, a "your day adds up" line when all is fine. */
export function DayWarnings({
  meals,
  goal,
  proteinGoal,
  mealIndex,
  showOk,
  onFix,
}: {
  meals: PlanMeal[];
  goal: number;
  proteinGoal: number;
  mealIndex?: number;
  showOk?: boolean;
  onFix?: () => void;
}) {
  const { t } = useTranslation();
  const energy = useEnergy();
  const list = dayChecks(meals, goal, proteinGoal, mealIndex);
  if (!list.length) {
    if (!showOk) return null;
    return (
      <View style={st.box} accessibilityRole="text">
        <Icon name="okCircle" size={20} color={colors.good} />
        <View style={{ flex: 1 }}>
          <Text style={st.title}>{t('mealEdit.okTitle')}</Text>
          <Text style={st.text}>{t('mealEdit.okText', { goal: energy.fmt(goal) })}</Text>
        </View>
      </View>
    );
  }
  const meal = (c: DayCheck) => ('slot' in c ? t(`today.meals.${c.slot}`).toLowerCase() : '');
  return (
    <>
      {list.map(c => {
        const bad = c.kind === 'over';
        const fix = (c.kind === 'over' || c.kind === 'under') && onFix;
        const text =
          c.kind === 'protein'
            ? t('mealEdit.proteinText', { have: c.have, goal: c.goal })
            : (c.kind === 'over' || c.kind === 'under') && !onFix
              ? t(`mealEdit.${c.kind}TextOwn`, { food: energy.fmt(c.kcal), goal: energy.fmt(goal) }) // your own meals: the app won't change them
              : t(`mealEdit.${c.kind}Text`, { food: energy.fmt(c.kcal), goal: energy.fmt(goal), meal: meal(c) });
        return (
          <View key={c.kind} style={[st.box, bad ? st.bad : st.warn]} accessibilityRole="alert">
            <Icon name="warning" size={20} color={bad ? colors.critical : colors.warn} />
            <View style={{ flex: 1 }}>
              <Text style={st.title}>{t(`mealEdit.${c.kind}Title`)}</Text>
              <Text style={st.text}>{text}</Text>
              {fix ? <Button small variant="ghost" title={t('mealEdit.fit')} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} onPress={onFix} /> : null}
            </View>
          </View>
        );
      })}
    </>
  );
}

const st = StyleSheet.create({
  nums: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.sm },
  numText: { color: colors.text2, fontSize: font.small },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.meterTrack, overflow: 'hidden', marginTop: 6 },
  fill: { height: 8, borderRadius: 4 },
  box: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', borderRadius: radius.md, padding: space.sm + 2, marginTop: space.sm, backgroundColor: 'rgba(255,255,255,0.06)' },
  bad: { backgroundColor: 'rgba(235,98,99,0.16)' },
  warn: { backgroundColor: 'rgba(242,179,61,0.14)' },
  title: { color: colors.text, fontWeight: '700', fontSize: font.body },
  text: { color: colors.text, fontSize: font.small, marginTop: 2 },
});
