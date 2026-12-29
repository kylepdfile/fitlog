// MAKE MY OWN MEALS: build the meal plan yourself, day by day. Every meal is the foods you choose, in
// the amounts you choose (grams, or pieces for things like eggs). You pick what each meal is (breakfast,
// lunch, dinner or a snack) and can change it by tapping its name. The day is shown against the food
// goal as you go, with the coach's tips, and a day can be copied to other days so the week is quick to fill.
import { router, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AddFood } from '@/components/AddFood';
import { CoachTip } from '@/components/CoachTip';
import { DayBar } from '@/components/DayCheck';
import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/PlanPhotos';
import { Sheet } from '@/components/Sheet';
import { Button, Card, confirm, Screen, Txt, toast } from '@/components/ui';
import { deviceRegion } from '@/food/region';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { fmtInt } from '@/lib/util';
import { mealNameKey } from '@/plan/mealNames';
import { addItem, addOwnMeal, itemAmount, itemInfo, itemStep, nextMealSlot, ownMealPlan, setMealSlot, stepItem, withTotals } from '@/plan/mealPlan';
import type { PlanPhoto } from '@/plan/photos';
import { weekdayName, weekdayOf } from '@/plan/workoutPlan';
import type { Meal, MealItem, PlanMeal } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';

const DAYS = [0, 1, 2, 3, 4, 5, 6];
const copyMeals = (meals: PlanMeal[]) => meals.map(m => ({ ...m, items: m.items.map(i => ({ ...i, own: i.own && { ...i.own } })) }));
const SLOTS: [Meal, PlanPhoto][] = [
  ['breakfast', 'oatsfruit'],
  ['lunch', 'sandwich'],
  ['dinner', 'plate'],
  ['snack', 'snack'],
];

/** Which meal is it? Breakfast, lunch, dinner or a snack, with the one it is now (or the one we suggest) ticked. */
function SlotSheet({ title, on, onPick, onClose }: { title: string; on: Meal | null; onPick: (m: Meal) => void; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet visible title={title} onClose={onClose}>
      <View style={{ gap: space.sm }}>
        {SLOTS.map(([slot, photo]) => {
          const name = t(`today.meals.${slot}`);
          return (
            <Pressable
              key={slot}
              accessibilityRole="button"
              accessibilityState={{ selected: slot === on }}
              accessibilityLabel={name}
              onPress={() => onPick(slot)}
              style={({ pressed }) => [st.slot, slot === on && st.slotOn, pressed && { opacity: 0.85 }]}>
              <Thumb photo={photo} size={48} rounded={10} />
              <Text style={[st.itemName, { flex: 1 }]}>{name}</Text>
              {slot === on && <Icon name="check" size={20} color={colors.accent} />}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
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
  // Picking what a new meal is ('new'), or changing what meal number i is.
  const [slotFor, setSlotFor] = useState<'new' | number | null>(null);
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
  const ideaName = (m: Pick<PlanMeal, 'idea' | 'items' | 'name'>) => m.name ?? t('planMaker.idea', { returnObjects: true })[mealNameKey(m)] ?? m.idea;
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
        <CoachTip meals={meals} goal={goal} proteinGoal={proteinGoal} own answers={plan?.answers} onChange={ms => editDay(() => ms)} />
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('myMeals.changeSlotLabel', { meal: mealName(m) })}
                onPress={() => setSlotFor(mi)}
                hitSlop={8}
                style={({ pressed }) => [st.slotBtn, pressed && { opacity: 0.7 }]}>
                <Text style={st.mealName}>{mealName(m)}</Text>
                <Icon name="down" size={22} color={colors.text2} />
              </Pressable>
              {(m.idea !== 'own' || !!m.name) && <Txt muted small>{ideaName(m)}</Txt>}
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

      <Pressable accessibilityRole="button" onPress={() => setSlotFor('new')} style={st.addMeal}>
        <Icon name="add" size={20} />
        <Text style={st.itemName}>{t('myMeals.addMeal')}</Text>
      </Pressable>
      {meals.length > 0 && (
        <Button variant="ghost" title={t('myMeals.copyTo', { day: dayName })} style={{ marginTop: space.sm }} onPress={() => { setCopyTo([]); setCopying(true); }} />
      )}
      <Button title={t('myMeals.save')} style={{ marginTop: space.lg }} onPress={save} />

      {adding !== null && meals[adding] && (
        <AddFood
          title={t('myMeals.addTo', { meal: mealName(meals[adding]).toLowerCase() })}
          onClose={() => setAdding(null)}
          onAdd={(it, name) => {
            setItems(adding, addItem(meals[adding].items, it));
            setAdding(null);
            toast(t('mealEdit.added', { name }));
          }}
        />
      )}

      {slotFor !== null && (
        <SlotSheet
          title={slotFor === 'new' ? t('myMeals.whichMeal') : t('myMeals.changeSlot', { meal: mealName(meals[slotFor]) })}
          on={slotFor === 'new' ? nextMealSlot(meals) : (meals[slotFor]?.slot ?? null)}
          onClose={() => setSlotFor(null)}
          onPick={slot => {
            const i = slotFor;
            setSlotFor(null);
            if (i === 'new') editDay(ms => addOwnMeal(ms, slot));
            else editDay(ms => setMealSlot(ms, i, slot));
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
  slotBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', minHeight: 36 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, minHeight: 64, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2 },
  slotOn: { borderColor: colors.accent, borderWidth: 2 },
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
});
