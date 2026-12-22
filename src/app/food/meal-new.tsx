// SAVE A MEAL: put foods together and save them as one meal, e.g. "My usual breakfast", so they can all be
// added with one tap later. Any food can go in: the everyday foods, the food database, your own foods
// (or a new one, made right there) and foods you had before, each in the amount you eat.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AddFood } from '@/components/AddFood';
import { Icon } from '@/components/Icon';
import { Button, Card, CardTitle, Field, Input, Screen, toast, Txt } from '@/components/ui';
import { useEnergy } from '@/lib/names';
import { addItem, itemAmount, itemInfo, itemStep, mealToFoods, stepItem, withTotals } from '@/plan/mealPlan';
import type { MealItem, MealPart } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';

export default function MealNew() {
  const { t } = useTranslation();
  const energy = useEnergy();
  const saveMyMeal = useApp(s => s.saveMyMeal);
  const [name, setName] = useState('');
  const [items, setItems] = useState<MealItem[]>([]);
  const [adding, setAdding] = useState(false);
  const meal = useMemo(() => withTotals({ idea: 'own', slot: 'snack', items, kcal: 0, protein: 0, carbs: 0, fat: 0 }), [items]);

  const save = () => {
    if (!name.trim()) return toast(t('food.mealNew.typeName'));
    if (!items.length) return toast(t('food.mealNew.pickOne'));
    // Saved just as the foods go into the diary, so "Add all" logs exactly these amounts.
    const parts: MealPart[] = mealToFoods(meal, '').map(f => ({
      name: f.name,
      kcal: f.kcal,
      protein: f.protein,
      carbs: f.carbs,
      fat: f.fat,
      amount: f.amount,
      unit: f.unit,
      per100: f.per100,
    }));
    saveMyMeal({ name: name.trim(), items: parts });
    toast(t('food.mealNew.saved'));
    router.back();
  };

  return (
    <Screen title={t('food.mealNew.title')} back>
      <Card>
        <Field label={t('food.mealNew.name')}>
          <Input value={name} onChangeText={setName} placeholder={t('food.mealNew.namePlaceholder')} accessibilityLabel={t('food.mealNew.name')} maxLength={50} />
        </Field>
      </Card>
      <Card>
        <CardTitle right={items.length ? <Txt muted small>{t('mealEdit.kcalProtein', { food: energy.fmt(meal.kcal), g: meal.protein })}</Txt> : undefined}>
          {t('food.mealNew.pick')}
        </CardTitle>
        {items.length === 0 && (
          <Txt muted small style={{ marginBottom: space.sm }}>
            {t('food.mealNew.none')}
          </Txt>
        )}
        {items.map((it, j) => {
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
                  onPress={() => setItems(xs => (last ? xs.filter((_, k) => k !== j) : xs.map((x, k) => (k === j ? stepItem(x, -1) : x))))}
                  style={st.stepBtn}>
                  <Icon name={last ? 'delete' : 'remove'} size={20} color={last ? colors.critical : colors.text} />
                </Pressable>
                <Text style={st.amount}>{itemAmount(it)}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.more', { name: info.name })} onPress={() => setItems(xs => xs.map((x, k) => (k === j ? stepItem(x, 1) : x)))} style={st.stepBtn}>
                  <Icon name="add" size={20} />
                </Pressable>
              </View>
            </View>
          );
        })}
        <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={st.addFood}>
          <Icon name="add" size={18} color={colors.accent} />
          <Text style={st.addFoodText}>{t('mealEdit.addFood')}</Text>
        </Pressable>
      </Card>
      <Button title={items.length ? `${t('food.mealNew.save')} · ${energy.fmt(meal.kcal)}` : t('food.mealNew.save')} icon="check" onPress={save} />

      {adding && (
        <AddFood
          title={t('food.mealNew.addTo')}
          onClose={() => setAdding(false)}
          onAdd={(it, food) => {
            setItems(xs => addItem(xs, it));
            setAdding(false);
            toast(t('mealEdit.added', { name: food }));
          }}
        />
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  itemName: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface2, borderRadius: radius.md },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  amount: { minWidth: 56, textAlign: 'center', color: colors.text, fontWeight: '700', fontSize: font.small },
  addFood: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, marginTop: space.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  addFoodText: { color: colors.accent, fontSize: font.small + 1, fontWeight: '700' },
});
