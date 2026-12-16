// Change one meal of the meal plan: make it exactly what you want (more or less of each food, take
// foods out, add any food), or pick another ready-made meal. Shows the meal's numbers and the whole
// day against the goal as you go, with warnings when it's too much or too little.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COMMON_FOODS, commonMatches, goodFor } from '@/food/common';
import { useEnergy } from '@/lib/names';
import {
  addItem,
  dayChecks,
  fitOtherMeals,
  ideaPhoto,
  ideasFor,
  itemAmount,
  itemInfo,
  kcalForMeal,
  mealItemsText,
  newItem,
  sizeIdea,
  stepItem,
  withTotals,
} from '@/plan/mealPlan';
import type { MealItem, PlanMeal } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';
import { DayBar, DayWarnings } from './DayCheck';
import { Icon } from './Icon';
import { Thumb } from './PlanPhotos';
import { Button, IconButton, Input, Tag, toast } from './ui';

type Group = 'all' | 'b' | 'l' | 's' | 'mine';
interface Choice {
  key: string;
  name: string;
  sub: string;
  item: MealItem;
}

export function MealEditor({ day, index, eaten, onClose }: { day: number; index: number; eaten: Set<number>; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const energy = useEnergy();
  const plan = useApp(s => s.mealPlan);
  const proteinGoal = useApp(s => s.settings.proteinGoal);
  const myFoods = useApp(s => s.myFoods);
  const days = useApp(s => s.days);
  const replacePlanDay = useApp(s => s.replacePlanDay);
  const [start] = useState(() => plan?.days[day] ?? []);
  const [draft, setDraft] = useState<PlanMeal[]>(start);
  const [tab, setTab] = useState<'edit' | 'pick'>('edit');
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<Group>('all');

  const meal = draft[index];
  const ideaName = (id: string) => t('planMaker.idea', { returnObjects: true })[id] ?? id;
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

  // Foods to add: the everyday foods, plus your own foods and foods you scanned or searched before.
  const mine = useMemo<Choice[]>(() => {
    const out: Choice[] = myFoods.map(f => ({
      key: `my:${f.id}`,
      name: f.name,
      sub: `${f.portion} · ${energy.fmt(f.kcal)}`,
      item: { food: 'own', g: 1, own: { name: f.name, portion: f.portion, each: { kcal: f.kcal, protein: f.protein } } },
    }));
    const seen = new Set([...out.map(c => c.name.toLowerCase()), ...COMMON_FOODS.map(f => f.name.toLowerCase())]);
    for (const key of Object.keys(days).sort().reverse()) {
      for (const f of days[key].food) {
        const name = f.brand ? `${f.name} (${f.brand})` : f.name;
        if (f.planMeal || !f.per100?.kcal || !f.amount || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const unit = f.unit ?? 'g';
        out.push({ key: `recent:${name}`, name, sub: `${f.amount} ${unit} · ${energy.fmt(f.kcal)}`, item: { food: 'own', g: f.amount, own: { name, unit, per100: f.per100 } } });
      }
      if (out.length >= 60) break;
    }
    return out;
  }, [myFoods, days, energy]);

  const choices = useMemo<Choice[]>(() => {
    const term = q.trim().toLowerCase();
    const everyday = COMMON_FOODS.filter(f =>
      group === 'all' ? true : group === 'b' ? goodFor(f, 'breakfast') : group === 'l' ? goodFor(f, 'lunch') || goodFor(f, 'dinner') : group === 's' ? goodFor(f, 'snack') : false,
    ).map(f => {
      const item = newItem(f.id)!;
      const n = itemInfo(item).nums;
      return { key: f.id, name: f.name, sub: `${f.portion} · ${energy.fmt(n.kcal)} · ${t('mealEdit.proteinG', { g: Math.round(n.protein * 10) / 10 })}`, item };
    });
    const list = group === 'mine' ? mine : group === 'all' ? [...everyday, ...mine] : everyday;
    if (!term) return list;
    // Everyday foods also match what people call them ("drumstick" finds Chicken drumstick, "wors" finds Boerewors).
    const called = new Set(COMMON_FOODS.filter(f => commonMatches(f, term)).map(f => f.id));
    return list.filter(c => called.has(c.key) || c.name.toLowerCase().includes(term));
  }, [q, group, mine, energy, t]);

  if (!plan || !meal) return null;

  /** Change this meal's foods by hand: from now on it's "your way" and the app won't resize it. */
  const change = (items: MealItem[]) => setDraft(d => d.map((m, i) => (i === index ? withTotals({ ...m, items, custom: true }) : m)));
  const pick = (m: PlanMeal) => {
    setDraft(d => d.map((x, i) => (i === index ? { ...m, custom: false } : x)));
    setTab('edit');
  };
  const fit = () => {
    const next = fitOtherMeals(plan, draft, new Set([...eaten, index]));
    setDraft(next);
    const off = dayChecks(next, goal, 0).some(c => c.kind === 'over' || c.kind === 'under');
    toast(t(off ? 'mealEdit.fitCant' : 'mealEdit.fitDone'));
  };
  const add = (c: Choice) => {
    change(addItem(meal.items, c.item));
    setAdding(false);
    setQ('');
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
                ListEmptyComponent={<Text style={st.empty}>{t(group === 'mine' && !q.trim() ? 'mealEdit.mineEmpty' : 'mealEdit.noMatch')}</Text>}
                renderItem={({ item: c }) => (
                  <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.addNamed', { name: c.name })} onPress={() => add(c)} style={({ pressed }) => [st.food, pressed && { backgroundColor: colors.surface2 }]}>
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
                <FlatList
                  data={ideas}
                  keyExtractor={m => m.idea}
                  ListHeaderComponent={<Text style={[st.muted, { marginBottom: space.sm }]}>{t('mealEdit.pickHint')}</Text>}
                  renderItem={({ item: m }) => {
                    const on = m.idea === meal.idea && !meal.custom;
                    return (
                      <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => pick(m)} style={[st.idea, on && st.ideaOn]}>
                        <Thumb photo={ideaPhoto(m.idea)} size={52} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={st.name}>{ideaName(m.idea)}</Text>
                          <Text style={st.muted} numberOfLines={2}>
                            {mealItemsText(m)}
                          </Text>
                          <Text style={st.muted}>{t('mealEdit.kcalProtein', { food: energy.fmt(m.kcal), g: m.protein })}</Text>
                        </View>
                      </Pressable>
                    );
                  }}
                />
              ) : (
                <ScrollView keyboardShouldPersistTaps="handled">
                  <View style={st.mealHead}>
                    <Thumb photo={ideaPhoto(meal.idea)} size={52} />
                    <View style={{ flex: 1 }}>
                      <Text style={st.slot}>{slotName}</Text>
                      <Text style={[st.name, { fontSize: font.title }]}>{ideaName(meal.idea)}</Text>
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
                  <Pressable accessibilityRole="button" onPress={() => { setGroup('all'); setAdding(true); }} style={st.addBtn}>
                    <Icon name="add" size={20} />
                    <Text style={st.name}>{t('mealEdit.addFood')}</Text>
                  </Pressable>

                  <Text style={st.label}>{t('mealEdit.wholeDay')}</Text>
                  <DayBar meals={draft} goal={goal} proteinGoal={proteinGoal} />
                  <DayWarnings meals={draft} goal={goal} proteinGoal={proteinGoal} mealIndex={index} showOk onFix={fit} />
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
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface2, borderRadius: radius.md },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  amount: { minWidth: 52, textAlign: 'center', color: colors.text, fontWeight: '700', fontSize: font.small },
  addBtn: { flexDirection: 'row', gap: space.xs, alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: space.sm, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.3)' },
  foot: { flexDirection: 'row', gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  idea: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface2, borderRadius: radius.lg, padding: space.sm, marginBottom: space.sm, borderWidth: 2, borderColor: 'transparent' },
  ideaOn: { borderColor: colors.accent },
  chip: { paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.surface2 },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.text2, fontSize: font.small + 1 },
  food: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.xs, borderRadius: radius.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  plus: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  empty: { color: colors.text2, textAlign: 'center', padding: space.lg },
});
