// Change one meal of the meal plan: make it exactly what you want (more or less of each food, take
// foods out, add any food), or pick another meal: one they saved (My meals) or a ready-made one, with a
// search. Shows the meal's numbers and the whole day against the goal as you go, with warnings when it's
// too much or too little.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useEnergy } from '@/lib/names';
import { mealNameKey } from '@/plan/mealNames';
import {
  addItem,
  dayChecks,
  fitOtherMeals,
  fromMyMeal,
  ideaPhoto,
  ideasFor,
  itemAmount,
  itemInfo,
  kcalForMeal,
  mealItemsText,
  mealMatches,
  sizeIdea,
  stepItem,
  withTotals,
} from '@/plan/mealPlan';
import type { MealItem, PlanMeal } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';
import { DayBar, DayWarnings } from './DayCheck';
import { FoodSearch, type FoodChoice } from './FoodSearch';
import { Icon } from './Icon';
import { Thumb } from './PlanPhotos';
import { Button, IconButton, Input, Tag, toast } from './ui';

export function MealEditor({ day, index, eaten, onClose }: { day: number; index: number; eaten: Set<number>; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const energy = useEnergy();
  const plan = useApp(s => s.mealPlan);
  const proteinGoal = useApp(s => s.settings.proteinGoal);
  const replacePlanDay = useApp(s => s.replacePlanDay);
  const [start] = useState(() => plan?.days[day] ?? []);
  const [draft, setDraft] = useState<PlanMeal[]>(start);
  const [tab, setTab] = useState<'edit' | 'pick'>('edit');
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const myMeals = useApp(s => s.myMeals);

  const meal = draft[index];
  const ideaName = (m: Pick<PlanMeal, 'idea' | 'items' | 'name'>) => m.name ?? t('planMaker.idea', { returnObjects: true })[mealNameKey(m)] ?? m.idea;
  const slotName = meal ? t(`today.meals.${meal.slot}`) : '';
  const goal = plan?.kcal ?? 0;

  // Ready-made meals for this slot, each sized to what the day still needs.
  const ideas = useMemo(() => {
    if (!plan || !meal) return [];
    const kcal = kcalForMeal(draft, index, plan.kcal);
    return ideasFor(plan, meal.slot)
      .map(id => sizeIdea(plan, id, meal.slot, kcal))
      .filter((m): m is PlanMeal => !!m);
    // Only when the tab opens or the other meals change, not on every tap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, tab, meal?.slot]);

  if (!plan || !meal) return null;

  // Pick another meal: the meals they saved first (as they saved them), then the ready-made ones. The search
  // looks in the names and the foods.
  type Row = { kind: 'head'; key: string; text: string; hint?: string } | { kind: 'meal'; key: string; m: PlanMeal; mine: boolean };
  const mine = myMeals.map(x => ({ id: x.id, m: fromMyMeal(x, meal.slot) })).filter(x => mealMatches(x.m, ideaName(x.m), q));
  const others = ideas.filter(m => mealMatches(m, ideaName(m), q));
  const rows: Row[] = [];
  if (mine.length || (!q.trim() && !myMeals.length)) {
    rows.push({ kind: 'head', key: 'h-mine', text: t('mealEdit.myMeals'), hint: myMeals.length ? undefined : t('mealEdit.myMealsHint') });
    rows.push(...mine.map(x => ({ kind: 'meal' as const, key: `mine:${x.id}`, m: x.m, mine: true })));
  }
  if (others.length) {
    rows.push({ kind: 'head', key: 'h-ideas', text: t('mealEdit.mealIdeas') });
    rows.push(...others.map(m => ({ kind: 'meal' as const, key: m.idea, m, mine: false })));
  }

  /** Change this meal's foods by hand: from now on it's "your way" and the app won't resize it. */
  const change = (items: MealItem[]) => setDraft(d => d.map((m, i) => (i === index ? withTotals({ ...m, items, custom: true }) : m)));
  const pick = (m: PlanMeal) => {
    setDraft(d => d.map((x, i) => (i === index ? { ...m, custom: !!m.custom } : x)));
    setTab('edit');
  };
  const fit = () => {
    const next = fitOtherMeals(plan, draft, new Set([...eaten, index]));
    setDraft(next);
    const off = dayChecks(next, goal, 0).some(c => c.kind === 'over' || c.kind === 'under');
    toast(t(off ? 'mealEdit.fitCant' : 'mealEdit.fitDone'));
  };
  const add = (c: FoodChoice) => {
    change(addItem(meal.items, c.item));
    setAdding(false);
    toast(t('mealEdit.added', { name: c.name }));
  };
  const save = () => {
    replacePlanDay(day, draft);
    toast(t('mealEdit.saved'));
    onClose();
  };
  const back = () => (adding ? setAdding(false) : onClose());
  const n = withTotals(meal);

  return (
    <Modal visible animationType="slide" transparent onRequestClose={back}>
      <View style={st.backdrop}>
        <View style={[st.sheet, { paddingBottom: insets.bottom + space.md }]}>
          <View style={st.head}>
            {adding && <IconButton icon="back" label={t('common.back')} onPress={() => setAdding(false)} />}
            <Text style={st.title} numberOfLines={1} accessibilityRole="header">
              {adding ? t('mealEdit.addFood') : t('mealEdit.title', { meal: slotName.toLowerCase() })}
            </Text>
            <IconButton icon="close" label={t('common.close')} onPress={onClose} />
          </View>

          {adding ? (
            <FoodSearch onPick={add} />
          ) : (
            <>
              <View style={st.tabs} accessibilityRole="tablist">
                {(['edit', 'pick'] as const).map(k => (
                  <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={[st.tab, tab === k && st.tabOn]}>
                    <Text style={[st.tabText, tab === k && { color: colors.accentInk }]}>{t(k === 'edit' ? 'mealEdit.editTab' : 'mealEdit.pickTab')}</Text>
                  </Pressable>
                ))}
              </View>

              {tab === 'pick' ? (
                <>
                  <Input value={q} onChangeText={setQ} placeholder={t('mealEdit.searchMeals')} accessibilityLabel={t('mealEdit.searchMeals')} autoCorrect={false} style={{ marginBottom: space.sm }} />
                  <FlatList
                    data={rows}
                    keyExtractor={r => r.key}
                    keyboardShouldPersistTaps="handled"
                    ListHeaderComponent={q.trim() ? undefined : <Text style={st.muted}>{t('mealEdit.pickHint')}</Text>}
                    ListEmptyComponent={<Text style={st.empty}>{t('mealEdit.noMatch')}</Text>}
                    renderItem={({ item: r }) => {
                      if (r.kind === 'head')
                        return (
                          <View style={st.sectionHead}>
                            <Text style={st.section} accessibilityRole="header">
                              {r.text}
                            </Text>
                            {r.hint && <Text style={st.muted}>{r.hint}</Text>}
                          </View>
                        );
                      const m = r.m;
                      const on = r.mine ? meal.name === m.name : m.idea === meal.idea && !meal.custom && !meal.name;
                      return (
                        <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => pick(m)} style={[st.idea, on && st.ideaOn]}>
                          <Thumb photo={ideaPhoto(m.idea)} size={52} />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={st.name}>{ideaName(m)}</Text>
                            <Text style={st.muted} numberOfLines={2}>
                              {mealItemsText(m)}
                            </Text>
                            <Text style={st.muted}>{t('mealEdit.kcalProtein', { food: energy.fmt(m.kcal), g: m.protein })}</Text>
                          </View>
                        </Pressable>
                      );
                    }}
                  />
                </>
              ) : (
                <ScrollView keyboardShouldPersistTaps="handled">
                  <View style={st.mealHead}>
                    <Thumb photo={ideaPhoto(meal.idea)} size={52} />
                    <View style={{ flex: 1 }}>
                      <Text style={st.slot}>{slotName}</Text>
                      <Text style={[st.name, { fontSize: font.title }]}>{ideaName(meal)}</Text>
                    </View>
                    {meal.custom && <Tag accent>{t('mealEdit.yourWay')}</Tag>}
                  </View>
                  <View style={st.macros}>
                    {[
                      [String(energy.show(n.kcal)), energy.unit],
                      [`${n.protein} g`, t('mealEdit.protein')],
                      [`${n.carbs ?? 0} g`, t('mealEdit.carbs')],
                      [`${n.fat ?? 0} g`, t('mealEdit.fat')],
                    ].map(([v, l]) => (
                      <View key={l} style={st.macro}>
                        <Text style={st.macroNum}>{v}</Text>
                        <Text style={st.muted}>{l}</Text>
                      </View>
                    ))}
                  </View>

                  <Text style={st.label}>{t('mealEdit.foods')}</Text>
                  {meal.items.length === 0 && <Text style={st.muted}>{t('mealEdit.noFood')}</Text>}
                  {meal.items.map((it, j) => {
                    const info = itemInfo(it);
                    return (
                      <View key={`${it.food}:${it.own?.name ?? ''}:${j}`} style={st.itemRow}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={st.name}>{info.name}</Text>
                          <Text style={st.muted}>{t('mealEdit.kcalProtein', { food: energy.fmt(info.nums.kcal), g: Math.round(info.nums.protein) })}</Text>
                        </View>
                        <View style={st.stepper}>
                          <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.less', { name: info.name })} hitSlop={2} onPress={() => change(meal.items.map((x, k) => (k === j ? stepItem(x, -1) : x)))} style={st.stepBtn}>
                            <Icon name="remove" size={20} />
                          </Pressable>
                          <Text style={st.amount}>{itemAmount(it)}</Text>
                          <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.more', { name: info.name })} hitSlop={2} onPress={() => change(meal.items.map((x, k) => (k === j ? stepItem(x, 1) : x)))} style={st.stepBtn}>
                            <Icon name="add" size={20} />
                          </Pressable>
                        </View>
                        <IconButton icon="close" size={18} color={colors.text2} label={t('mealEdit.remove', { name: info.name })} onPress={() => change(meal.items.filter((_, k) => k !== j))} />
                      </View>
                    );
                  })}
                  <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={st.addBtn}>
                    <Icon name="add" size={20} />
                    <Text style={st.name}>{t('mealEdit.addFood')}</Text>
                  </Pressable>

                  <Text style={st.label}>{t('mealEdit.wholeDay')}</Text>
                  <DayBar meals={draft} goal={goal} proteinGoal={proteinGoal} />
                  <DayWarnings meals={draft} goal={goal} proteinGoal={proteinGoal} mealIndex={index} showOk onFix={plan.own ? undefined : fit} />
                  {(meal.custom || meal.idea !== start[index]?.idea) && start[index] && (
                    <Button small variant="ghost" title={t('mealEdit.reset')} style={{ alignSelf: 'flex-start', marginTop: space.md }} onPress={() => setDraft(d => d.map((m, i) => (i === index ? start[index] : m)))} />
                  )}
                </ScrollView>
              )}
              <View style={st.foot}>
                <Button variant="ghost" title={t('common.cancel')} style={{ flex: 1 }} onPress={onClose} />
                {tab === 'edit' && <Button title={t('mealEdit.save', { meal: slotName.toLowerCase() })} style={{ flex: 1 }} onPress={save} />}
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 640, height: '94%', backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg, paddingTop: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginBottom: space.sm },
  title: { color: colors.text, fontSize: font.title + 2, fontWeight: '800', flex: 1 },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: radius.md, padding: 4, gap: 4, marginBottom: space.sm },
  tab: { flex: 1, minHeight: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.accent },
  tabText: { color: colors.text2, fontWeight: '700', fontSize: font.body },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginVertical: space.sm },
  slot: { color: '#ffb088', fontSize: 12, fontWeight: '700' },
  name: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.text2, fontSize: font.small },
  macros: { flexDirection: 'row', gap: 6, marginBottom: space.sm },
  macro: { flex: 1, backgroundColor: colors.surface2, borderRadius: radius.md, paddingVertical: space.sm, alignItems: 'center' },
  macroNum: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  label: { color: colors.text2, fontSize: font.small, fontWeight: '700', marginTop: space.md, marginBottom: space.xs },
  sectionHead: { marginTop: space.md, marginBottom: space.sm },
  section: { color: colors.text, fontSize: font.body + 1, fontWeight: '800' },
  empty: { color: colors.text2, fontSize: font.small, textAlign: 'center', padding: space.lg },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface2, borderRadius: radius.md },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  amount: { minWidth: 52, textAlign: 'center', color: colors.text, fontWeight: '700', fontSize: font.small },
  addBtn: { flexDirection: 'row', gap: space.xs, alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: space.sm, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.3)' },
  foot: { flexDirection: 'row', gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  idea: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface2, borderRadius: radius.lg, padding: space.sm, marginBottom: space.sm, borderWidth: 2, borderColor: 'transparent' },
  ideaOn: { borderColor: colors.accent },
});
