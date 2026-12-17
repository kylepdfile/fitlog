// MAKE MY OWN MEALS: build the meal plan yourself, day by day. Every meal is the foods you choose, in
// the amounts you choose (grams, or pieces for things like eggs). The day is shown against the food
// goal as you go, and a day can be copied to other days so the week is quick to fill.
import { router, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DayBar, DayWarnings } from '@/components/DayCheck';
import { FoodSearch, type FoodChoice } from '@/components/FoodSearch';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { Button, Card, confirm, IconButton, Screen, Txt, toast } from '@/components/ui';
import { commonById } from '@/food/common';
import { deviceRegion } from '@/food/region';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { fmtInt } from '@/lib/util';
import { addItem, addOwnMeal, countText, itemAmount, itemInfo, itemStep, ownMealPlan, stepItem, withTotals } from '@/plan/mealPlan';
import { weekdayName, weekdayOf } from '@/plan/workoutPlan';
import type { MealItem, PlanMeal } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';

const DAYS = [0, 1, 2, 3, 4, 5, 6];
const copyMeals = (meals: PlanMeal[]) => meals.map(m => ({ ...m, items: m.items.map(i => ({ ...i, own: i.own && { ...i.own } })) }));

/** Quick amounts for a food: grams (or ml), or how many pieces / portions. */
function presets(it: MealItem): { label: string; g: number }[] {
  const { unit } = itemInfo(it);
  if (unit === 'portion') return [0.5, 1, 1.5, 2, 3].map(n => ({ label: countText(n), g: n }));
  const piece = commonById(it.food)?.g ?? 100;
  if (unit === 'piece') return [1, 2, 3, 4, 5].map(n => ({ label: String(n), g: n * piece }));
  return [50, 100, 150, 200, 250].map(g => ({ label: `${g} ${unit}`, g }));
}

/** Pick a food, then how much of it. */
function AddFood({ mealName, onAdd, onClose }: { mealName: string; onAdd: (it: MealItem, name: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const energy = useEnergy();
  const [picked, setPicked] = useState<FoodChoice | null>(null);
  const [item, setItem] = useState<MealItem | null>(null);
  const pick = (c: FoodChoice) => {
    setPicked(c);
    setItem(c.item);
  };
  const back = () => (picked ? setPicked(null) : onClose());
  const info = item ? itemInfo(item) : null;
  const byWeight = info?.unit === 'g' || info?.unit === 'ml';

  return (
    <Modal visible animationType="slide" transparent onRequestClose={back} statusBarTranslucent>
      <View style={st.backdrop}>
        <View style={[st.sheet, { paddingBottom: insets.bottom + space.md }]}>
          <View style={st.head}>
            {picked && <IconButton icon="back" label={t('common.back')} onPress={() => setPicked(null)} />}
            <Text style={st.title} numberOfLines={1} accessibilityRole="header">
              {picked ? picked.name : t('myMeals.addTo', { meal: mealName.toLowerCase() })}
            </Text>
            <IconButton icon="close" label={t('common.close')} onPress={onClose} />
          </View>
          {!picked || !item || !info ? (
            <FoodSearch onPick={pick} />
          ) : (
            <View style={{ gap: space.md }}>
              <Txt muted>{t('myMeals.howMuch')}</Txt>
              <View style={st.amountRow}>
                <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.less', { name: info.name })} onPress={() => setItem(stepItem(item, -1))} style={st.bigStep}>
                  <Icon name="remove" size={24} />
                </Pressable>
                {byWeight ? (
                  <View style={st.amountBox}>
                    <TextInput
                      value={String(Math.round(item.g))}
                      onChangeText={v => {
                        const n = Number(v.replace(/[^0-9]/g, ''));
                        setItem({ ...item, g: Math.min(5000, n) });
                      }}
                      keyboardType="number-pad"
                      selectTextOnFocus
                      accessibilityLabel={t('myMeals.howMuch')}
                      style={[st.amountInput, { width: 100 }]}
                    />
                    <Text style={st.amountUnit}>{info.unit}</Text>
                  </View>
                ) : (
                  <Text style={[st.amountInput, { minWidth: 120 }]}>{itemAmount(item)}</Text>
                )}
                <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.more', { name: info.name })} onPress={() => setItem(stepItem(item, 1))} style={st.bigStep}>
                  <Icon name="add" size={24} />
                </Pressable>
              </View>
              <View style={st.presets}>
                {presets(item).map(p => {
                  const on = Math.abs(p.g - item.g) < 0.01;
                  return (
                    <Pressable key={p.label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setItem({ ...item, g: p.g })} style={[st.preset, on && st.presetOn]}>
                      <Text style={st.presetText}>{p.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={st.nums}>{t('mealEdit.kcalProtein', { food: energy.fmt(info.nums.kcal), g: Math.round(info.nums.protein) })}</Text>
              <Button
                title={t('myMeals.addTo', { meal: mealName.toLowerCase() })}
                disabled={!(item.g > 0)}
                onPress={() => onAdd(item, info.name)}
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

export default function MyMeals() {
  const { t } = useTranslation();
  const energy = useEnergy();
  const plan = useApp(s => s.mealPlan);
  const goal = useApp(s => s.settings.calorieGoal);
  const proteinGoal = useApp(s => s.settings.proteinGoal);
  const saveMealPlan = useApp(s => s.saveMealPlan);
  // Starts from the plan you have now (if any), so you can change it instead of starting from nothing.
  const [start] = useState<PlanMeal[][]>(() => DAYS.map(d => copyMeals(plan?.days[d] ?? [])));
  const [days, setDays] = useState(start);
  const [day, setDay] = useState(() => weekdayOf());
  const [adding, setAdding] = useState<number | null>(null);
  const [copying, setCopying] = useState(false);
  const [copyTo, setCopyTo] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const after = useRef<(() => void) | null>(null);

  // Leaving with changes that aren't saved asks first.
  const dirty = JSON.stringify(days) !== JSON.stringify(start);
  usePreventRemove(dirty && !done, ({ repeat }) => {
    void confirm(t('myMeals.leave'), t('myMeals.leaveYes'), t('common.cancel')).then(ok => {
      if (!ok) return;
      after.current = repeat; // carry on leaving once the guard is off
      setDone(true);
    });
  });
  useEffect(() => {
    if (done) after.current?.();
  }, [done]);

  const meals = days[day];
  const dayName = weekdayName(day, 'long');
  const mealName = (m: PlanMeal) => t(`today.meals.${m.slot}`);
  const ideaName = (id: string) => t('planMaker.idea', { returnObjects: true })[id] ?? id;
  const editDay = (fn: (ms: PlanMeal[]) => PlanMeal[]) => setDays(ds => ds.map((ms, i) => (i === day ? fn(ms) : ms)));
  const setItems = (mi: number, items: MealItem[]) => editDay(ms => ms.map((m, k) => (k === mi ? withTotals({ ...m, items, custom: true }) : m)));
  const dayKcal = (ms: PlanMeal[]) => ms.reduce((s, m) => s + m.kcal, 0);
  const copyFrom = [1, 2, 3, 4, 5, 6].map(k => (day - k + 7) % 7).find(d => days[d].length > 0);

  const save = () => {
    if (!days.some(ms => ms.some(m => m.items.length))) {
      toast(t('myMeals.needFood'));
      return;
    }
    saveMealPlan(ownMealPlan(days, goal, plan?.answers ?? { foods: [], meals: [], avoid: [], pattern: 'three', region: deviceRegion() }));
    toast(t('myMeals.saved'));
    after.current = () => router.back();
    setDone(true);
  };
  const doCopy = () => {
    setDays(ds => ds.map((ms, i) => (copyTo.includes(i) ? copyMeals(ds[day]) : ms)));
    setCopying(false);
    setCopyTo([]);
    toast(t('myMeals.copied'));
  };

  return (
    <Screen title={t('myMeals.title')} back>
      <Txt muted style={{ marginBottom: space.sm, marginHorizontal: space.xs }}>
        {t('myMeals.sub')}
      </Txt>

      <View style={st.days}>
        {DAYS.map(d => {
          const on = d === day;
          const kcal = dayKcal(days[d]);
          const sub = days[d].length ? fmtInt(energy.show(kcal), deviceLocale()) : t('myMeals.dayEmpty');
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t('myMeals.dayChip', { day: weekdayName(d, 'long'), food: days[d].length ? energy.fmt(kcal) : t('myMeals.dayEmpty') })}
              onPress={() => setDay(d)}
              style={[st.dayChip, on && st.dayChipOn]}>
              <Text style={[st.dayChipName, on && { color: colors.accentInk }]} numberOfLines={1}>
                {weekdayName(d, 'short')}
              </Text>
              <Text style={[st.dayChipSub, on && { color: colors.accentInk }]} numberOfLines={1} adjustsFontSizeToFit>
                {sub}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Card>
        <Text style={st.dayTitle}>{dayName}</Text>
        <DayBar meals={meals} goal={goal} proteinGoal={proteinGoal} />
        {meals.some(m => m.items.length) && <DayWarnings meals={meals} goal={goal} proteinGoal={proteinGoal} />}
      </Card>

      {meals.length === 0 && (
        <Card>
          <Txt muted style={{ textAlign: 'center', marginBottom: copyFrom !== undefined ? space.md : 0 }}>
            {t('myMeals.empty', { day: dayName })}
          </Txt>
          {copyFrom !== undefined && (
            <Button variant="ghost" title={t('myMeals.copyHere', { day: weekdayName(copyFrom, 'long') })} onPress={() => editDay(() => copyMeals(days[copyFrom]))} />
          )}
        </Card>
      )}

      {meals.map((m, mi) => (
        <Card key={`${day}:${mi}:${m.slot}`}>
          <View style={st.mealHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.mealName}>{mealName(m)}</Text>
              {m.idea !== 'own' && <Txt muted small>{ideaName(m.idea)}</Txt>}
            </View>
            <Text style={st.mealKcal}>{energy.fmt(m.kcal)}</Text>
          </View>
          {m.items.length === 0 && <Txt muted small>{t('myMeals.noFoodYet')}</Txt>}
          {m.items.map((it, j) => {
            const info = itemInfo(it);
            const last = it.g <= itemStep(it) + 0.001;
            return (
              <View key={`${it.food}:${it.own?.name ?? ''}:${j}`} style={st.itemRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.itemName}>{info.name}</Text>
                  <Txt muted small>
                    {t('mealEdit.kcalProtein', { food: energy.fmt(info.nums.kcal), g: Math.round(info.nums.protein) })}
                  </Txt>
                </View>
                <View style={st.stepper}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={last ? t('mealEdit.remove', { name: info.name }) : t('mealEdit.less', { name: info.name })}
                    onPress={() => setItems(mi, last ? m.items.filter((_, k) => k !== j) : m.items.map((x, k) => (k === j ? stepItem(x, -1) : x)))}
                    style={st.stepBtn}>
                    <Icon name={last ? 'delete' : 'remove'} size={20} color={last ? colors.critical : colors.text} />
                  </Pressable>
                  <Text style={st.amount}>{itemAmount(it)}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.more', { name: info.name })} onPress={() => setItems(mi, m.items.map((x, k) => (k === j ? stepItem(x, 1) : x)))} style={st.stepBtn}>
                    <Icon name="add" size={20} />
                  </Pressable>
                </View>
              </View>
            );
          })}
          <View style={st.mealFoot}>
            <Pressable accessibilityRole="button" onPress={() => setAdding(mi)} style={st.footBtn}>
              <Icon name="add" size={18} color={colors.accent} />
              <Text style={[st.footText, { color: colors.accent }]}>{t('mealEdit.addFood')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('myMeals.removeMealLabel', { meal: mealName(m).toLowerCase() })} onPress={() => editDay(ms => ms.filter((_, k) => k !== mi))} style={st.footBtn}>
              <Text style={[st.footText, { color: colors.text2, fontWeight: '400' }]}>{t('myMeals.removeMeal')}</Text>
            </Pressable>
          </View>
        </Card>
      ))}

      <Pressable accessibilityRole="button" onPress={() => editDay(addOwnMeal)} style={st.addMeal}>
        <Icon name="add" size={20} />
        <Text style={st.itemName}>{t('myMeals.addMeal')}</Text>
      </Pressable>
      {meals.length > 0 && (
        <Button variant="ghost" title={t('myMeals.copyTo', { day: dayName })} style={{ marginTop: space.sm }} onPress={() => { setCopyTo([]); setCopying(true); }} />
      )}
      <Button title={t('myMeals.save')} style={{ marginTop: space.lg }} onPress={save} />

      {adding !== null && meals[adding] && (
        <AddFood
          mealName={mealName(meals[adding])}
          onClose={() => setAdding(null)}
          onAdd={(it, name) => {
            setItems(adding, addItem(meals[adding].items, it));
            setAdding(null);
            toast(t('mealEdit.added', { name }));
          }}
        />
      )}

      <Sheet
        visible={copying}
        title={t('myMeals.copyTitle', { day: dayName })}
        onClose={() => setCopying(false)}
        footer={<Button title={copyTo.length ? t('myMeals.copyN', { count: copyTo.length }) : t('myMeals.pickDays')} disabled={!copyTo.length} style={{ flex: 1 }} onPress={doCopy} />}>
        <View style={st.copyGrid}>
          {DAYS.filter(d => d !== day).map(d => {
            const on = copyTo.includes(d);
            return (
              <Pressable
                key={d}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={weekdayName(d, 'long')}
                onPress={() => setCopyTo(c => (on ? c.filter(x => x !== d) : [...c, d]))}
                style={[st.copyDay, on && st.copyDayOn]}>
                {on && <Icon name="check" size={16} color={colors.accent} />}
                <Text style={st.itemName}>{weekdayName(d, 'short')}</Text>
              </Pressable>
            );
          })}
        </View>
        <Txt muted small style={{ marginTop: space.md }}>
          {t('myMeals.copyHint')}
        </Txt>
      </Sheet>
    </Screen>
  );
}

const st = StyleSheet.create({
  days: { flexDirection: 'row', gap: 4, marginBottom: space.md },
  dayChip: { flex: 1, minHeight: 52, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  dayChipOn: { backgroundColor: colors.accent },
  dayChipName: { color: colors.text, fontWeight: '800', fontSize: font.small },
  dayChipSub: { color: colors.text2, fontSize: 10, marginTop: 2 },
  dayTitle: { color: colors.text, fontSize: font.title, fontWeight: '800', marginBottom: space.sm },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xs },
  mealName: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  mealKcal: { color: colors.text2, fontSize: font.small },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  itemName: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface2, borderRadius: radius.md },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  amount: { minWidth: 56, textAlign: 'center', color: colors.text, fontWeight: '700', fontSize: font.small },
  mealFoot: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: space.xs },
  footBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: space.xs },
  footText: { fontSize: font.small + 1, fontWeight: '700' },
  addMeal: { flexDirection: 'row', gap: space.xs, alignItems: 'center', justifyContent: 'center', minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(15,17,21,0.6)' },
  copyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  copyDay: { width: '31%', flexDirection: 'row', gap: 6, minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  copyDayOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 640, height: '94%', backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg, paddingTop: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginBottom: space.sm },
  title: { color: colors.text, fontSize: font.title + 2, fontWeight: '800', flex: 1 },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  bigStep: { width: 56, height: 56, borderRadius: radius.lg, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  amountBox: { flexDirection: 'row', alignItems: 'baseline', gap: 4, width: 150, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: colors.accent },
  amountInput: { color: colors.text, fontSize: 40, fontWeight: '800', textAlign: 'center', minWidth: 80, padding: 0 },
  amountUnit: { color: colors.text2, fontSize: font.title, fontWeight: '700' },
  presets: { flexDirection: 'row', gap: 6 },
  preset: { flex: 1, minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  presetOn: { borderColor: colors.accent },
  presetText: { color: colors.text, fontSize: font.small },
  nums: { color: colors.text, fontSize: font.body, fontWeight: '700', textAlign: 'center' },
});
