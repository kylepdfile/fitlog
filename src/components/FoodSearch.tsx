// Search every food to put in a meal: the everyday foods (with groups like Breakfast or Snacks), plus
// your own foods and foods you scanned or searched before, and (when you type) the many more built-in
// foods. A food that isn't there can be made right here ("Create your own food"). Used by the meal
// editor, "Make my own meals" and "Save a meal".
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { COMMON_FOODS, commonMatches, findFoods, goodFor, type CommonFood } from '@/food/common';
import { useEnergy } from '@/lib/names';
import { itemInfo, newItem } from '@/plan/mealPlan';
import type { MealItem, MyFood } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';
import { Icon } from './Icon';
import { MyFoodForm } from './MyFoodForm';
import { Button, Input, toast } from './ui';

type Group = 'all' | 'b' | 'l' | 's' | 'mine';
export interface FoodChoice {
  key: string;
  name: string;
  sub: string;
  item: MealItem; // one normal portion
}

/** One of your own foods as a choice: one portion of it (`facts`: its energy, and its protein when known). */
const ownChoice = (f: Pick<MyFood, 'id' | 'name' | 'portion' | 'kcal' | 'protein'>, facts: string[]): FoodChoice => ({
  key: `my:${f.id}`,
  name: f.name,
  sub: [f.portion, ...facts].filter(Boolean).join(' · '),
  item: { food: 'own', g: 1, own: { name: f.name, portion: f.portion, each: { kcal: f.kcal, protein: f.protein } } },
});

export function FoodSearch({ onPick }: { onPick: (c: FoodChoice) => void }) {
  const { t } = useTranslation();
  const energy = useEnergy();
  const myFoods = useApp(s => s.myFoods);
  const days = useApp(s => s.days);
  const saveMyFood = useApp(s => s.saveMyFood);
  // Its energy, and its protein when it's known.
  const facts = useCallback((f: { kcal: number; protein?: number }) => [energy.fmt(f.kcal), f.protein ? t('mealEdit.proteinG', { g: Math.round(f.protein * 10) / 10 }) : ''], [energy, t]);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<Group>('all');
  const [creating, setCreating] = useState(false);

  const mine = useMemo<FoodChoice[]>(() => {
    const out: FoodChoice[] = myFoods.map(f => ownChoice(f, facts(f)));
    const seen = new Set([...out.map(c => c.name.toLowerCase()), ...COMMON_FOODS.map(f => f.name.toLowerCase())]);
    for (const key of Object.keys(days).sort().reverse()) {
      for (const f of days[key].food) {
        const name = f.brand ? `${f.name} (${f.brand})` : f.name;
        if (f.planMeal || !f.per100?.kcal || !f.amount || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const unit = f.unit ?? 'g';
        out.push({ key: `recent:${name}`, name, sub: [`${f.amount} ${unit}`, ...facts(f)].filter(Boolean).join(' · '), item: { food: 'own', g: f.amount, own: { name, unit, per100: f.per100 } } });
      }
      if (out.length >= 60) break;
    }
    return out;
  }, [myFoods, days, facts]);

  // A built-in food as a choice: one normal portion.
  const choice = useCallback(
    (f: CommonFood): FoodChoice => {
      const item = newItem(f.id)!;
      const n = itemInfo(item).nums;
      return { key: f.id, name: f.name, sub: `${f.portion} · ${energy.fmt(n.kcal)} · ${t('mealEdit.proteinG', { g: Math.round(n.protein * 10) / 10 })}`, item };
    },
    [energy, t],
  );

  const choices = useMemo<FoodChoice[]>(() => {
    const term = q.trim().toLowerCase();
    const everyday = COMMON_FOODS.filter(f =>
      group === 'all' ? true : group === 'b' ? goodFor(f, 'breakfast') : group === 'l' ? goodFor(f, 'lunch') || goodFor(f, 'dinner') : group === 's' ? goodFor(f, 'snack') : false,
    ).map(choice);
    const list = group === 'mine' ? mine : group === 'all' ? [...everyday, ...mine] : everyday;
    if (!term) return list;
    // Everyday foods also match what people call them ("drumstick" finds Chicken drumstick, "wors" finds Boerewors).
    const called = new Set(COMMON_FOODS.filter(f => commonMatches(f, term)).map(f => f.id));
    const hits = list.filter(c => called.has(c.key) || c.name.toLowerCase().includes(term));
    // Names that start with what was typed first ("beef" shows Beef mince before Corned beef).
    const starts = (c: FoodChoice) => (c.name.toLowerCase().startsWith(term) ? 0 : 1);
    const sorted = hits.map((c, i) => ({ c, i })).sort((a, b) => starts(a.c) - starts(b.c) || a.i - b.i).map(x => x.c);
    if (group !== 'all') return sorted;
    // Then the many more built-in foods (raw chicken thighs, a latte, a cheeseburger...), unless one of
    // them was already logged before and is in the list.
    const have = new Set(sorted.map(c => c.name.toLowerCase()));
    return [...sorted, ...findFoods(term, 40, false).filter(f => !have.has(f.name.toLowerCase())).map(choice)];
  }, [q, group, mine, choice]);

  // Making a new food: saved to My foods, then picked like any other food.
  if (creating) {
    return (
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.lg }}>
        <Text style={st.createTitle}>{t('mealEdit.create')}</Text>
        <Text style={[st.muted, { marginBottom: space.md }]}>{t('mealEdit.createHint')}</Text>
        <MyFoodForm
          start={{ name: q.trim() }}
          actions={read => (
            <>
              <Button
                title={t('mealEdit.createAndAdd')}
                icon="add"
                style={{ marginBottom: space.sm }}
                onPress={() => {
                  const food = read();
                  if (!food) return;
                  const id = saveMyFood(food);
                  toast(t('food.myFood.saved'));
                  setCreating(false);
                  onPick(ownChoice({ id, ...food }, facts(food)));
                }}
              />
              <Button variant="ghost" title={t('common.cancel')} onPress={() => setCreating(false)} />
            </>
          )}
        />
      </ScrollView>
    );
  }

  const createRow = (
    <Pressable accessibilityRole="button" onPress={() => setCreating(true)} style={({ pressed }) => [st.create, pressed && { backgroundColor: colors.surface2 }]}>
      <View style={st.createIcon}>
        <Icon name="edit" size={18} color={colors.accent} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={st.name}>{t('mealEdit.create')}</Text>
        <Text style={st.muted}>{t('mealEdit.createSub')}</Text>
      </View>
    </Pressable>
  );

  return (
    <>
      <Input value={q} onChangeText={setQ} placeholder={t('mealEdit.search')} accessibilityLabel={t('mealEdit.search')} autoCorrect={false} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginVertical: space.sm }} contentContainerStyle={{ gap: space.xs }}>
        {(['all', 'b', 'l', 's', 'mine'] as Group[]).map(g => (
          <Pressable key={g} accessibilityRole="button" accessibilityState={{ selected: g === group }} onPress={() => setGroup(g)} style={[st.chip, g === group && st.chipOn]}>
            <Text style={[st.chipText, g === group && { color: colors.accentInk, fontWeight: '700' }]}>{t(`mealEdit.group.${g}`)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <FlatList
        data={choices}
        keyExtractor={c => c.key}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={group === 'mine' ? createRow : undefined}
        ListEmptyComponent={<Text style={st.empty}>{t(group === 'mine' && !q.trim() ? 'mealEdit.mineEmpty' : 'mealEdit.noMatch')}</Text>}
        ListFooterComponent={
          group === 'mine' ? undefined : (
            <View style={{ marginTop: space.sm }}>
              <Text style={[st.muted, { marginHorizontal: space.xs, marginBottom: 2 }]}>{t('mealEdit.cantFind')}</Text>
              {createRow}
            </View>
          )
        }
        renderItem={({ item: c }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.addNamed', { name: c.name })} onPress={() => onPick(c)} style={({ pressed }) => [st.food, pressed && { backgroundColor: colors.surface2 }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.name}>{c.name}</Text>
              <Text style={st.muted}>{c.sub}</Text>
            </View>
            <View style={st.plus}>
              <Icon name="add" size={20} color={colors.accentInk} />
            </View>
          </Pressable>
        )}
      />
    </>
  );
}

const st = StyleSheet.create({
  name: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.text2, fontSize: font.small },
  chip: { paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.surface2 },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.text2, fontSize: font.small + 1 },
  food: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.xs, borderRadius: radius.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  plus: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  empty: { color: colors.text2, textAlign: 'center', padding: space.lg },
  create: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.xs, borderRadius: radius.sm },
  createIcon: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  createTitle: { color: colors.text, fontSize: font.title, fontWeight: '800', marginBottom: 2 },
});
