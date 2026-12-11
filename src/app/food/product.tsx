// FOOD DETAILS: choose how much you had, check (or fix) the nutrition, and add it to a meal.
// Opened from search results, a scanned barcode, or a recent food.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Big, Button, Card, CardTitle, Field, NumberInput, Row, Screen, Segmented, Tag, toast, Txt } from '@/components/ui';
import { commonById } from '@/food/common';
import { defaultMeal, findFood, isMeal, MEALS } from '@/food/meals';
import { cachedProduct, forAmount, productByBarcode, rememberProduct, type FoodProduct } from '@/food/openFoodFacts';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { fmtInt, kcalTo } from '@/lib/util';
import type { Meal, Per100 } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, space } from '@/theme';

type Load = { state: 'loading' } | { state: 'ready'; product: FoodProduct; amount?: number } | { state: 'notFound' } | { state: 'failed' };

/** The pack size in g/ml when the label gives a single simple amount ("500 g", "1 l", "330ml"). */
function packAmount(p: FoodProduct): number | undefined {
  const m = p.quantity?.match(/^\s*([\d.,]+)\s*(g|kg|ml|cl|l)\s*$/i);
  if (!m) return undefined;
  const n = parseFloat(m[1].replace(',', '.'));
  const mult = { g: 1, kg: 1000, ml: 1, cl: 10, l: 1000 }[m[2].toLowerCase() as 'g'];
  const v = n * mult;
  return Number.isFinite(v) && v > 0 && v <= 5000 ? Math.round(v) : undefined;
}

function Details({ product, startAmount, meal: startMeal }: { product: FoodProduct; startAmount?: number; meal: Meal }) {
  const { t } = useTranslation();
  const addFood = useApp(s => s.addFood);
  const [amount, setAmount] = useState<number | undefined>(startAmount ?? product.servingG ?? 100);
  const [per100, setPer100] = useState<Per100>(product.per100);
  const energy = useEnergy();
  // The energy box shows exactly what was typed (in kJ or kcal); per100 keeps it in kcal.
  const [energyIn, setEnergyIn] = useState(product.per100.kcal === undefined ? undefined : Math.round(kcalTo(product.per100.kcal, energy.unit)));
  const [meal, setMeal] = useState<Meal>(startMeal);
  const loc = deviceLocale();
  const unit = product.unit;
  const pack = packAmount(product);
  const total = forAmount(per100, amount ?? 0);
  const setP = (k: keyof Per100) => (v: number | undefined) => setPer100(p => ({ ...p, [k]: v }));

  const add = () => {
    if (!amount) return toast(t('food.typeAmount'));
    if (per100.kcal === undefined) return toast(t('food.typeKcal', { unit, energy: energy.unit }));
    addFood({
      name: product.name,
      brand: product.brand,
      barcode: product.code || undefined,
      kcal: total.kcal,
      protein: total.protein,
      carbs: total.carbs,
      fat: total.fat,
      amount,
      unit,
      per100,
      meal,
    });
    toast(t('food.added', { name: product.name, meal: t(`today.meals.${meal}`) }));
    router.dismissTo('/');
  };

  const chips: { label: string; value: number }[] = [];
  if (product.servingG) chips.push({ label: t('food.oneServing', { amount: fmtInt(product.servingG, loc), unit }), value: product.servingG });
  chips.push({ label: t('food.hundred', { unit }), value: 100 });
  if (pack && pack !== 100 && pack !== product.servingG) chips.push({ label: t('food.wholePack', { amount: fmtInt(pack, loc), unit }), value: pack });

  return (
    <>
      <Card>
        <Txt bold style={{ fontSize: 20, marginBottom: space.xs }}>
          {product.name}
        </Txt>
        {(product.brand || product.quantity) && (
          <Txt muted style={{ marginBottom: space.md }}>
            {[product.brand, product.quantity].filter(Boolean).join(' · ')}
          </Txt>
        )}
        <Field label={t('food.amount', { unit })}>
          <NumberInput decimal value={amount} onChange={setAmount} accessibilityLabel={t('food.amount', { unit })} />
        </Field>
        <Row wrap style={{ marginBottom: space.md }}>
          {chips.map(c => (
            <Button key={c.label} small variant={amount === c.value ? 'primary' : 'ghost'} title={c.label} onPress={() => setAmount(c.value)} />
          ))}
        </Row>
        <Txt muted small>
          {t('food.total')}
        </Txt>
        <Big value={per100.kcal === undefined ? '–' : fmtInt(energy.show(total.kcal), loc)} of={energy.unit} />
        <Txt muted>{t('food.macros', { p: total.protein ?? '–', c: total.carbs ?? '–', f: total.fat ?? '–' })}</Txt>
      </Card>

      <Card>
        <CardTitle>{t('food.meal')}</CardTitle>
        <Segmented<Meal> value={meal} onChange={setMeal} options={MEALS.map(m => ({ value: m, label: t(`today.meals.${m}`) }))} />
        <Button title={t('food.addTo', { meal: t(`today.meals.${meal}`) })} onPress={add} />
      </Card>

      <Card>
        <CardTitle>{t('food.per100Title', { unit })}</CardTitle>
        {per100.kcal === undefined && (
          <Tag accent>{t('food.noCalories')}</Tag>
        )}
        <Row wrap gap={space.md}>
          <Field label={t('food.energy', { unit: energy.unit })}>
            <NumberInput
              decimal
              value={energyIn}
              onChange={v => {
                setEnergyIn(v);
                setPer100(p => ({ ...p, kcal: v === undefined ? undefined : energy.fromInput(v) }));
              }}
              accessibilityLabel={t('food.energy', { unit: energy.unit })}
            />
          </Field>
          <Field label={t('food.protein')}>
            <NumberInput decimal value={per100.protein} onChange={setP('protein')} accessibilityLabel={t('food.protein')} />
          </Field>
        </Row>
        <Row wrap gap={space.md}>
          <Field label={t('food.carbs')}>
            <NumberInput decimal value={per100.carbs} onChange={setP('carbs')} accessibilityLabel={t('food.carbs')} />
          </Field>
          <Field label={t('food.fat')}>
            <NumberInput decimal value={per100.fat} onChange={setP('fat')} accessibilityLabel={t('food.fat')} />
          </Field>
        </Row>
        <Txt muted small>
          {t('food.sourceNote')}
        </Txt>
      </Card>
    </>
  );
}

export default function FoodProductScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ code?: string; recent?: string; common?: string; meal?: string }>();
  const meal = isMeal(params.meal) ? params.meal : defaultMeal();
  const days = useApp(s => s.days);
  const [load, setLoad] = useState<Load>(() => {
    if (params.recent) {
      const f = findFood(days, params.recent);
      if (f) {
        const product: FoodProduct = { code: f.barcode ?? '', name: f.name, brand: f.brand, unit: f.unit ?? 'g', per100: f.per100 ?? {} };
        return { state: 'ready', product, amount: f.amount };
      }
      return { state: 'notFound' };
    }
    if (params.common) {
      const f = commonById(params.common);
      if (f) return { state: 'ready', product: { code: '', name: f.name, unit: f.unit, per100: { kcal: f.kcal, protein: f.protein }, servingG: f.g, quantity: t('food.onePortion', { portion: f.portion }) } };
      return { state: 'notFound' };
    }
    const cached = params.code ? cachedProduct(params.code) : undefined;
    return cached ? { state: 'ready', product: cached } : { state: 'loading' };
  });
  const [attempt, setAttempt] = useState(0);
  const code = params.code;

  useEffect(() => {
    if (load.state !== 'loading' || !code) return;
    let alive = true;
    productByBarcode(code)
      .then(p => {
        if (!alive) return;
        if (p) rememberProduct(p);
        setLoad(p ? { state: 'ready', product: p } : { state: 'notFound' });
      })
      .catch(() => alive && setLoad({ state: 'failed' }));
    return () => {
      alive = false;
    };
  }, [code, load.state, attempt]);

  return (
    <Screen title={t('food.searchTitle')} back>
      {load.state === 'loading' && (
        <Card>
          <ActivityIndicator color={colors.accent} style={{ marginVertical: space.md }} />
          <Txt muted style={{ textAlign: 'center' }}>
            {t('food.loading')}
          </Txt>
        </Card>
      )}
      {load.state === 'notFound' && (
        <Card>
          <Txt style={{ marginBottom: space.md }}>{t('food.notFound', { code: code ?? '' })}</Txt>
          <Button title={t('food.scanAgain')} icon="barcode" onPress={() => router.replace({ pathname: '/food/scan', params: { meal } })} style={{ marginBottom: space.sm }} />
          <Button variant="ghost" title={t('food.searchFood')} icon="search" onPress={() => router.replace({ pathname: '/food/search', params: { meal } })} />
        </Card>
      )}
      {load.state === 'failed' && (
        <Card>
          <Txt style={{ marginBottom: space.md }}>{t('food.lookupFailed')}</Txt>
          <Button
            title={t('food.tryAgain')}
            onPress={() => {
              setLoad({ state: 'loading' });
              setAttempt(a => a + 1);
            }}
          />
        </Card>
      )}
      {load.state === 'ready' && <Details product={load.product} startAmount={load.amount} meal={meal} />}
    </Screen>
  );
}
