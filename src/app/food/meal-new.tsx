// SAVE A MEAL: pick foods logged before and save them together, e.g. "My usual breakfast".
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Card, CardTitle, Empty, Field, Grow, Input, Screen, toast, Txt } from '@/components/ui';
import { recentFoods } from '@/food/meals';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { fmtInt } from '@/lib/util';
import { useApp } from '@/store/useApp';
import { colors, radius, space } from '@/theme';

export default function MealNew() {
  const { t } = useTranslation();
  const days = useApp(s => s.days);
  const saveMyMeal = useApp(s => s.saveMyMeal);
  const foods = useMemo(() => recentFoods(days, 40), [days]);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const energy = useEnergy();
  const loc = deviceLocale();

  const toggle = (id: string) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
  const total = foods.filter(f => picked.includes(f.id)).reduce((a, f) => a + f.kcal, 0);

  const save = () => {
    if (!name.trim()) return toast(t('food.mealNew.typeName'));
    if (!picked.length) return toast(t('food.mealNew.pickOne'));
    const items = foods
      .filter(f => picked.includes(f.id))
      .map(f => ({ name: f.name, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, amount: f.amount, unit: f.unit, barcode: f.barcode, brand: f.brand, per100: f.per100 }));
    saveMyMeal({ name: name.trim(), items });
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
        <CardTitle>{t('food.mealNew.pick')}</CardTitle>
        {foods.length === 0 ? (
          <Empty>{t('food.mealNew.none')}</Empty>
        ) : (
          <>
            <Txt muted small style={{ marginBottom: space.sm }}>
              {t('food.mealNew.pickHint')}
            </Txt>
            {foods.map(f => {
              const on = picked.includes(f.id);
              return (
                <Pressable
                  key={f.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={f.name}
                  onPress={() => toggle(f.id)}
                  style={({ pressed }) => [st.row, pressed && { backgroundColor: colors.surface2 }]}>
                  <View style={[st.box, on && st.boxOn]}>{on && <Icon name="check" size={18} color={colors.accentInk} />}</View>
                  <Grow>
                    <Txt bold numberOfLines={1}>
                      {f.name}
                    </Txt>
                    <Txt muted small numberOfLines={1}>
                      {[f.amount ? `${fmtInt(f.amount, loc)} ${f.unit ?? 'g'}` : null, energy.fmt(f.kcal)].filter(Boolean).join(' · ')}
                    </Txt>
                  </Grow>
                </Pressable>
              );
            })}
          </>
        )}
      </Card>
      {foods.length > 0 && (
        <Button
          title={picked.length ? `${t('food.mealNew.save')} · ${energy.fmt(total)}` : t('food.mealNew.save')}
          icon="check"
          onPress={save}
        />
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.sm, marginHorizontal: -space.sm, borderRadius: radius.md },
  box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
});
