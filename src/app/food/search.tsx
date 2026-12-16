// ADD FOOD: suggestions for this meal, your saved meals and own foods, search, voice and barcode.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { FoodRow } from '@/components/FoodRow';
import { Button, Card, CardTitle, confirm, Empty, IconButton, Input, Row, Screen, Segmented, toast, Txt } from '@/components/ui';
import { COMMON_FOODS, commonMatches, commonToFood, goodFor, suggestFor, type CommonFood } from '@/food/common';
import { deviceRegion } from '@/food/region';
import { defaultMeal, isMeal, MEALS, recentFoods } from '@/food/meals';
import { rememberProduct, searchFoods, type FoodProduct } from '@/food/openFoodFacts';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { fmtInt } from '@/lib/util';
import type { FoodItem, Meal, MyFood, MyMeal } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, space } from '@/theme';

type Tab = 'ideas' | 'meals' | 'foods';
const isTab = (v: unknown): v is Tab => v === 'ideas' || v === 'meals' || v === 'foods';

/** Everyday foods whose name (or what people call them) contains the typed words. */
function matchCommon(q: string): CommonFood[] {
  const w = q.trim().toLowerCase();
  if (w.length < 2) return [];
  // Best matches first: names that start with the word, then names that have it, then other names for the food.
  const rank = (f: CommonFood) => (f.name.toLowerCase().startsWith(w) ? 0 : f.name.toLowerCase().includes(w) ? 1 : 2);
  return COMMON_FOODS.filter(f => commonMatches(f, w))
    .map((f, i) => ({ f, i, r: rank(f) }))
    .sort((x, y) => x.r - y.r || x.i - y.i)
    .slice(0, 12)
    .map(x => x.f);
}

export default function FoodSearch() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ meal?: string; tab?: string; q?: string }>();
  const [meal, setMeal] = useState<Meal>(isMeal(params.meal) ? params.meal : defaultMeal());
  const [tab, setTab] = useState<Tab>(isTab(params.tab) ? params.tab : 'ideas');
  const [query, setQuery] = useState(params.q ?? '');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<FoodProduct[] | null>(null);
  const [failed, setFailed] = useState(false);
  const days = useApp(s => s.days);
  const myFoods = useApp(s => s.myFoods);
  const myMeals = useApp(s => s.myMeals);
  const addFood = useApp(s => s.addFood);
  const addFoods = useApp(s => s.addFoods);
  const deleteMyMeal = useApp(s => s.deleteMyMeal);
  const loc = deviceLocale();
  const energy = useEnergy();
  const mealName = t(`today.meals.${meal}`);

  // Foods eaten before, the ones usually eaten at this meal first.
  const recent = useMemo(() => {
    const all = recentFoods(days);
    return [...all.filter(f => f.meal === meal), ...all.filter(f => f.meal !== meal)].slice(0, 6);
  }, [days, meal]);
  const ideas = useMemo(() => {
    const had = new Set(recent.map(f => f.name.toLowerCase()));
    const region = deviceRegion();
    return COMMON_FOODS.filter(f => goodFor(f, meal) && suggestFor(f, region) && !had.has(f.name.toLowerCase())).slice(0, 10);
  }, [recent, meal]);

  const typed = query.trim();
  const localCommon = useMemo(() => matchCommon(typed), [typed]);
  const localMine = useMemo(() => (typed.length < 2 ? [] : myFoods.filter(f => f.name.toLowerCase().includes(typed.toLowerCase()))), [typed, myFoods]);

  const search = async (q = query) => {
    if (busy || !q.trim()) return;
    setBusy(true);
    setFailed(false);
    try {
      const found = await searchFoods(q);
      found.forEach(rememberProduct);
      setResults(found);
    } catch {
      setFailed(true);
      setResults([]);
    }
    setBusy(false);
  };

  // Opened with words to look for (e.g. from "Say what you ate"): search straight away.
  const searchedStart = useRef(false);
  useEffect(() => {
    if (searchedStart.current || !params.q) return;
    searchedStart.current = true;
    void search(params.q);
  });

  const added = (name: string) => toast(t('food.added', { name, meal: mealName }));

  const addRecent = (f: FoodItem) => {
    addFood({ name: f.name, brand: f.brand, barcode: f.barcode, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, amount: f.amount, unit: f.unit, per100: f.per100, meal });
    added(f.name);
  };
  const openRecent = (f: FoodItem) => {
    if (f.per100) return router.push({ pathname: '/food/product', params: { recent: f.id, meal } });
    addRecent(f);
  };
  const addCommon = (f: CommonFood) => {
    addFood({ ...commonToFood(f), meal });
    added(f.name);
  };
  const openCommon = (f: CommonFood) => router.push({ pathname: '/food/product', params: { common: f.id, meal } });
  const addMine = (f: MyFood) => {
    addFood({ name: f.name, kcal: f.kcal, protein: f.protein, meal });
    added(f.name);
  };
  const addMeal = (m: MyMeal) => {
    addFoods(m.items.map(i => ({ ...i, meal })));
    toast(t('food.mealAdded', { name: m.name, meal: mealName }));
  };
  const removeMeal = async (m: MyMeal) => {
    if (await confirm(t('food.deleteMeal', { name: m.name }), t('food.delete'), t('common.cancel'))) deleteMyMeal(m.id);
  };

  const recentSub = (f: FoodItem) => [f.amount ? `${fmtInt(f.amount, loc)} ${f.unit ?? 'g'}` : null, energy.fmt(f.kcal)].filter(Boolean).join(' · ');
  const commonSub = (f: CommonFood) => `${f.portion} · ${energy.fmt(commonToFood(f).kcal)}`;
  const mineSub = (f: MyFood) => [f.portion, energy.fmt(f.kcal)].filter(Boolean).join(' · ');
  const productSub = (p: FoodProduct) =>
    [p.brand, p.per100.kcal !== undefined ? `${energy.fmt(p.per100.kcal)} ${t('food.perHundred', { unit: p.unit })}` : t('food.noCalories')]
      .filter(Boolean)
      .join(' · ');

  const commonRow = (f: CommonFood) => (
    <FoodRow key={f.id} title={f.name} sub={commonSub(f)} label={f.name} onPress={() => openCommon(f)} onAdd={() => addCommon(f)} addLabel={t('food.quickAdd', { name: f.name })} />
  );
  const mineRow = (f: MyFood) => (
    <FoodRow
      key={f.id}
      title={f.name}
      sub={mineSub(f)}
      label={t('food.edit', { name: f.name })}
      onPress={() => router.push({ pathname: '/food/my-food', params: { id: f.id, meal } })}
      onAdd={() => addMine(f)}
      addLabel={t('food.quickAdd', { name: f.name })}
    />
  );

  return (
    <Screen title={t('food.addToMeal', { meal: mealName })} back>
      <Segmented<Meal> value={meal} onChange={setMeal} options={MEALS.map(m => ({ value: m, label: t(`today.meals.${m}`) }))} />
      <Row style={{ marginBottom: space.sm }}>
        <View style={{ flex: 1 }}>
          <Input
            value={query}
            onChangeText={q => {
              setQuery(q);
              setResults(null);
            }}
            placeholder={t('food.searchPlaceholder')}
            accessibilityLabel={t('food.searchPlaceholder')}
            returnKeyType="search"
            onSubmitEditing={() => search()}
            autoCorrect={false}
          />
        </View>
        <Button icon="search" title="" label={t('food.search')} onPress={() => search()} disabled={busy} />
      </Row>
      <Row style={{ marginBottom: space.md }}>
        <Button
          variant="ghost"
          icon="mic"
          title={t('food.voiceButton')}
          onPress={() => router.push({ pathname: '/food/voice', params: { meal } })}
          style={{ flex: 1 }}
        />
        <Button variant="ghost" icon="barcode" title={t('food.scan')} onPress={() => router.push({ pathname: '/food/scan', params: { meal } })} style={{ flex: 1 }} />
      </Row>

      {typed.length > 0 ? (
        <>
          {(localMine.length > 0 || localCommon.length > 0) && (
            <Card>
              <CardTitle>{t('food.everyday')}</CardTitle>
              {localMine.map(mineRow)}
              {localCommon.map(commonRow)}
            </Card>
          )}
          {busy && <ActivityIndicator color={colors.accent} style={{ marginVertical: space.lg }} />}
          {!busy && results === null && (
            <Button variant="ghost" icon="search" title={t('food.searchMore', { q: typed })} onPress={() => search()} style={{ marginBottom: space.md }} />
          )}
          {!busy && results !== null && (
            <Card>
              <CardTitle>{t('food.fromDatabase')}</CardTitle>
              {failed ? (
                <Empty>{t('food.searchFailed')}</Empty>
              ) : results.length === 0 ? (
                <Empty>{t('food.noResults')}</Empty>
              ) : (
                results.map(p => (
                  <FoodRow
                    key={p.code}
                    title={p.name}
                    sub={productSub(p)}
                    label={`${p.name} ${p.brand ?? ''}`}
                    onPress={() => router.push({ pathname: '/food/product', params: { code: p.code, meal } })}
                  />
                ))
              )}
            </Card>
          )}
          <Txt muted small style={{ marginTop: space.sm }}>
            {t('food.sourceNote')}
          </Txt>
        </>
      ) : (
        <>
          <Segmented<Tab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'ideas', label: t('food.tabs.ideas') },
              { value: 'meals', label: t('food.tabs.meals') },
              { value: 'foods', label: t('food.tabs.foods') },
            ]}
          />

          {tab === 'ideas' && (
            <>
              {recent.length > 0 && (
                <Card>
                  <CardTitle icon="refresh">{t('food.ateBefore')}</CardTitle>
                  {recent.map(f => (
                    <FoodRow
                      key={f.id}
                      title={f.name}
                      sub={recentSub(f)}
                      label={f.name}
                      onPress={() => openRecent(f)}
                      onAdd={() => addRecent(f)}
                      addLabel={t('food.quickAdd', { name: f.name })}
                    />
                  ))}
                </Card>
              )}
              <Card>
                <CardTitle icon="star">{t('food.ideasFor', { meal: mealName.toLowerCase() })}</CardTitle>
                {ideas.map(commonRow)}
              </Card>
            </>
          )}

          {tab === 'meals' && (
            <Card>
              {myMeals.length === 0 && <Empty>{t('food.myMealsHint')}</Empty>}
              {myMeals.map(m => (
                <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                  <View style={{ flex: 1 }}>
                    <FoodRow
                      title={m.name}
                      sub={t('food.mealSummary', { count: m.items.length, energy: energy.fmt(m.items.reduce((a, i) => a + i.kcal, 0)) })}
                      label={t('food.addAll') + ' ' + m.name}
                      onPress={() => addMeal(m)}
                      onAdd={() => addMeal(m)}
                      addLabel={t('food.addAll') + ' ' + m.name}
                    />
                  </View>
                  <IconButton icon="delete" label={t('food.delete') + ' ' + m.name} color={colors.text2} onPress={() => removeMeal(m)} />
                </View>
              ))}
              <Button
                variant="ghost"
                icon="add"
                title={t('food.saveMeal')}
                onPress={() => router.push({ pathname: '/food/meal-new', params: { meal } })}
                style={{ marginTop: space.sm }}
              />
            </Card>
          )}

          {tab === 'foods' && (
            <Card>
              {myFoods.length === 0 && <Empty>{t('food.myFoodsHint')}</Empty>}
              {myFoods.map(mineRow)}
              <Button
                variant="ghost"
                icon="add"
                title={t('food.addOwn')}
                onPress={() => router.push({ pathname: '/food/my-food', params: { meal } })}
                style={{ marginTop: space.sm }}
              />
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
