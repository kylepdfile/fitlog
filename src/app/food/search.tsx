// ADD FOOD: search the food database by name, scan a barcode, or re-add something eaten before.
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Card, CardTitle, Empty, Grow, Input, Row, Screen, Segmented, toast, Txt } from '@/components/ui';
import { defaultMeal, isMeal, MEALS, recentFoods } from '@/food/meals';
import { rememberProduct, searchFoods, type FoodProduct } from '@/food/openFoodFacts';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { fmtInt } from '@/lib/util';
import type { FoodItem, Meal } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, radius, space } from '@/theme';

function ListRow({ title, sub, onPress, label }: { title: string; sub: string; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [st.row, pressed && { backgroundColor: colors.surface2 }]}>
      <Grow>
        <Txt numberOfLines={1} bold>
          {title}
        </Txt>
        <Txt muted small numberOfLines={1}>
          {sub}
        </Txt>
      </Grow>
      <Icon name="chevron" size={18} color={colors.text2} />
    </Pressable>
  );
}

export default function FoodSearch() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ meal?: string }>();
  const [meal, setMeal] = useState<Meal>(isMeal(params.meal) ? params.meal : defaultMeal());
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<FoodProduct[] | null>(null);
  const [failed, setFailed] = useState(false);
  const days = useApp(s => s.days);
  const addFood = useApp(s => s.addFood);
  const recent = useMemo(() => recentFoods(days), [days]);
  const loc = deviceLocale();
  const energy = useEnergy();

  const search = async () => {
    if (busy || !query.trim()) return;
    setBusy(true);
    setFailed(false);
    try {
      const found = await searchFoods(query);
      found.forEach(rememberProduct);
      setResults(found);
    } catch {
      setFailed(true);
      setResults([]);
    }
    setBusy(false);
  };

  const openProduct = (p: FoodProduct) => router.push({ pathname: '/food/product', params: { code: p.code, meal } });

  const openRecent = (f: FoodItem) => {
    if (f.per100) return router.push({ pathname: '/food/product', params: { recent: f.id, meal } });
    // Typed in by hand: add the same again straight away.
    addFood({ name: f.name, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, meal });
    toast(t('food.added', { name: f.name, meal: t(`today.meals.${meal}`) }));
  };

  const productSub = (p: FoodProduct) =>
    [p.brand, p.per100.kcal !== undefined ? `${energy.fmt(p.per100.kcal)} ${t('food.perHundred', { unit: p.unit })}` : t('food.noCalories')]
      .filter(Boolean)
      .join(' · ');

  return (
    <Screen title={t('food.searchTitle')} back>
      <Segmented<Meal> value={meal} onChange={setMeal} options={MEALS.map(m => ({ value: m, label: t(`today.meals.${m}`) }))} />
      <Row style={{ marginBottom: space.sm }}>
        <View style={{ flex: 1 }}>
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder={t('food.searchPlaceholder')}
            accessibilityLabel={t('food.searchPlaceholder')}
            returnKeyType="search"
            onSubmitEditing={search}
            autoCorrect={false}
          />
        </View>
        <Button icon="search" title={t('food.search')} onPress={search} disabled={busy} />
      </Row>
      <Button
        variant="ghost"
        icon="barcode"
        title={t('food.scan')}
        onPress={() => router.push({ pathname: '/food/scan', params: { meal } })}
        style={{ marginBottom: space.md }}
      />

      {busy && <ActivityIndicator color={colors.accent} style={{ marginVertical: space.lg }} />}

      {!busy && results !== null && (
        <Card>
          <CardTitle>{t('food.results')}</CardTitle>
          {failed ? (
            <Empty>{t('food.searchFailed')}</Empty>
          ) : results.length === 0 ? (
            <Empty>{t('food.noResults')}</Empty>
          ) : (
            results.map(p => <ListRow key={p.code} title={p.name} sub={productSub(p)} label={`${p.name} ${p.brand ?? ''}`} onPress={() => openProduct(p)} />)
          )}
        </Card>
      )}

      {!busy && results === null && (
        <Card>
          <CardTitle>{t('food.recent')}</CardTitle>
          {recent.length === 0 ? (
            <Empty>{t('food.noRecent')}</Empty>
          ) : (
            recent.map(f => (
              <ListRow
                key={f.id}
                title={f.name}
                sub={[f.amount ? `${fmtInt(f.amount, loc)} ${f.unit ?? 'g'}` : null, energy.fmt(f.kcal)].filter(Boolean).join(' · ')}
                label={f.name}
                onPress={() => openRecent(f)}
              />
            ))
          )}
        </Card>
      )}

      <Txt muted small style={{ marginTop: space.sm }}>
        {t('food.sourceNote')}
      </Txt>
    </Screen>
  );
}

const st = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 56,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    marginHorizontal: -space.sm,
    borderRadius: radius.md,
  },
});
