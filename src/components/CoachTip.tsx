// THE COACH on a day of the meal plan: one tip at a time, with a fix that takes one tap (the maths is in
// src/plan/coach.ts). Short on protein: foods to add, a protein shake first. Too much food: a bit less of
// the foods it names (rice, oats...), the meals made to fit, or a meal made smaller. Too little: the meals
// made to fit, or a snack to add. All good: a short "eat all these meals and you'll hit your goals". After a tap it says what
// changed. Shown on Today, on each day in Plans, and while making your own meals.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useEnergy } from '@/lib/names';
import { coachDay, lessOf, shrinkMeal, takeSuggestion, type CoachOption } from '@/plan/coach';
import { mealItemsText, withTotals } from '@/plan/mealPlan';
import type { MealAnswers, PlanMeal } from '@/store/types';
import { colors, font, radius, space } from '@/theme';
import { Icon } from './Icon';
import { Thumb } from './PlanPhotos';
import { Button, toast } from './ui';

const NONE = new Set<number>();

export function CoachTip({
  meals,
  goal,
  proteinGoal,
  own,
  answers,
  keep = NONE,
  onChange,
  onFit,
}: {
  meals: PlanMeal[];
  goal: number;
  proteinGoal: number;
  /** Meals they made themselves (the coach only changes any meal when they tap). */
  own: boolean;
  answers?: Pick<MealAnswers, 'foods' | 'avoid' | 'region'>;
  /** Meals already eaten today: never changed. */
  keep?: Set<number>;
  onChange: (meals: PlanMeal[]) => void;
  /** Plans the app made: make the meals fit the goal again. */
  onFit?: () => void;
}) {
  const { t } = useTranslation();
  const energy = useEnergy();
  const tip = useMemo(() => coachDay(meals, goal, proteinGoal, answers, keep, own), [meals, goal, proteinGoal, answers, keep, own]);
  if (!tip) return null;

  if (tip.kind === 'good') {
    return (
      <View style={st.good} accessibilityRole="text">
        <Icon name="okCircle" size={18} color={colors.good} />
        <Text style={st.goodText}>{t('coach.good')}</Text>
      </View>
    );
  }

  // "White rice, Oats porridge and Peanuts"; more than three: "White rice, Oats porridge and other foods".
  const list = (names: string[]) => {
    const shown = names.length > 3 ? [...names.slice(0, 2), t('coach.more')] : names;
    return shown.length < 2 ? shown.join('') : `${shown.slice(0, -1).join(', ')} ${t('coach.and')} ${shown[shown.length - 1]}`;
  };
  const add = (o: CoachOption) => {
    const next = takeSuggestion(meals, o, goal, keep, own);
    onChange(next);
    const name = mealItemsText(withTotals({ idea: o.idea, slot: 'snack', items: [o.item], kcal: 0, protein: 0, carbs: 0, fat: 0 }));
    // Less of other foods (or a snack less) so the day stays on its goal: say which.
    const { less, gone } = lessOf(meals, next);
    const foods = list(less);
    if (gone.length) toast(t(less.length ? 'coach.addedSwapFit' : 'coach.addedSwap', { name, gone: list(gone), foods }));
    else toast(less.length ? t('coach.addedFit', { name, foods }) : t('coach.added', { name }));
  };

  let title: string;
  let text: string;
  let options: CoachOption[] = [];
  let action: { label: string; run: () => void } | null = null;
  if (tip.kind === 'toGo') {
    title = t('coach.toGoTitle');
    text = tip.protein > 0 ? t('coach.toGo', { food: energy.fmt(tip.kcal), g: tip.protein }) : t('coach.toGoFood', { food: energy.fmt(tip.kcal) });
    if (onFit) action = { label: t('coach.fit'), run: onFit };
  } else if (tip.kind === 'protein') {
    title = t('coach.proteinTitle', { have: tip.have, goal: tip.goal });
    text = t(tip.options.some(o => o.reaches) ? 'coach.proteinText' : 'coach.proteinCloser', { g: tip.goal - tip.have });
    options = tip.options;
  } else if (tip.kind === 'over') {
    title = t('coach.overTitle', { food: energy.fmt(tip.kcal) });
    const { trim, shrink: i } = tip;
    if (trim) {
      // A bit less of the foods lowest in protein (it says which), so the protein stays.
      const foods = list(lessOf(meals, trim).less);
      text = t('coach.overLess', { goal: energy.fmt(goal), foods });
      action = {
        label: t('coach.fit'),
        run: () => {
          onChange(trim);
          toast(t('coach.trimmed', { foods }));
        },
      };
    } else if (i !== null) {
      text = t('coach.overOwn', { goal: energy.fmt(goal) });
      const meal = t(`today.meals.${meals[i].slot}`);
      action = {
        label: t('coach.shrink', { meal: meal.toLowerCase() }),
        run: () => {
          onChange(shrinkMeal(meals, i, tip.kcal));
          toast(t('coach.shrunk', { meal }));
        },
      };
    } else {
      text = t('coach.overText', { goal: energy.fmt(goal) });
      if (onFit) action = { label: t('coach.fit'), run: onFit };
    }
  } else {
    title = t('coach.underTitle', { food: energy.fmt(tip.kcal) });
    text = t(own ? 'coach.underOwn' : 'coach.underText', { goal: energy.fmt(goal) });
    options = tip.options;
    if (!own && onFit) action = { label: t('coach.fit'), run: onFit };
  }

  return (
    <View style={st.box} accessibilityRole="summary">
      <View style={st.head}>
        <View style={st.badge}>
          <Icon name="bolt" size={14} color={colors.accentInk} />
          <Text style={st.badgeText}>{t('coach.name')}</Text>
        </View>
      </View>
      <Text style={st.title}>{title}</Text>
      <Text style={st.text}>{text}</Text>
      {options.map(o => {
        const name = mealItemsText(withTotals({ idea: o.idea, slot: 'snack', items: [o.item], kcal: 0, protein: 0, carbs: 0, fat: 0 }));
        const sub = tip.kind === 'protein' ? t('coach.optionProtein', { g: o.protein, food: energy.fmt(o.kcal) }) : t('coach.optionFood', { food: energy.fmt(o.kcal), g: o.protein });
        return (
          <View key={`${o.item.food}:${o.item.g}`} style={st.option}>
            <Thumb photo={o.photo} size={44} rounded={10} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.optionName} numberOfLines={2}>
                {name}
              </Text>
              <Text style={st.optionSub}>{sub}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('coach.addLabel', { name })} onPress={() => add(o)} style={({ pressed }) => [st.add, pressed && { opacity: 0.8 }]} hitSlop={4}>
              <Icon name="add" size={18} color={colors.accentInk} />
              <Text style={st.addText}>{t('coach.add')}</Text>
            </Pressable>
          </View>
        );
      })}
      {action && <Button small variant="ghost" title={action.label} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} onPress={action.run} />}
    </View>
  );
}

const st = StyleSheet.create({
  box: { borderRadius: radius.md, padding: space.sm + 4, marginTop: space.sm, marginBottom: space.xs, backgroundColor: 'rgba(51,140,237,0.14)', borderWidth: 1, borderColor: 'rgba(51,140,237,0.5)' },
  head: { flexDirection: 'row', marginBottom: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: colors.accentInk, fontSize: 12, fontWeight: '800' },
  title: { color: colors.text, fontWeight: '800', fontSize: font.body },
  text: { color: colors.text, fontSize: font.small, marginTop: 2, lineHeight: 19 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6, marginTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.15)' },
  optionName: { color: colors.text, fontWeight: '700', fontSize: font.small + 1 },
  optionSub: { color: colors.text2, fontSize: font.small },
  add: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36, paddingHorizontal: 10, borderRadius: radius.md, backgroundColor: colors.accent },
  addText: { color: colors.accentInk, fontWeight: '800', fontSize: font.small },
  good: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xs, marginBottom: space.xs },
  goodText: { color: colors.text2, fontSize: font.small, flex: 1 },
});
