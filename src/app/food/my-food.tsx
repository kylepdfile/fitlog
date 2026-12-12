// YOUR OWN FOOD: add a food that isn't in any database (e.g. a home-made meal), or change one.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Card, confirm, Field, Grow, Input, NumberInput, Row, Screen, Segmented, toast, Txt } from '@/components/ui';
import { defaultMeal, isMeal } from '@/food/meals';
import { useEnergy } from '@/lib/names';
import { kcalTo, toKcal } from '@/lib/util';
import type { EnergyUnit } from '@/store/types';
import { useApp } from '@/store/useApp';
import { space } from '@/theme';

export default function MyFoodScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string; meal?: string }>();
  const meal = isMeal(params.meal) ? params.meal : defaultMeal();
  const existing = useApp(s => s.myFoods.find(f => f.id === params.id));
  const saveMyFood = useApp(s => s.saveMyFood);
  const deleteMyFood = useApp(s => s.deleteMyFood);
  const addFood = useApp(s => s.addFood);
  const energy = useEnergy();
  const [name, setName] = useState(existing?.name ?? '');
  const [portion, setPortion] = useState(existing?.portion ?? '');
  const [energyIn, setEnergyIn] = useState<number | undefined>(existing ? Math.round(kcalTo(existing.kcal, energy.unit)) : undefined);
  const [protein, setProtein] = useState<number | undefined>(existing?.protein);
  // Typed just as the label shows it, in kJ or kcal (its own switch).
  const [inUnit, setInUnit] = useState<EnergyUnit>(energy.unit);
  const mealName = t(`today.meals.${meal}`);

  const save = (andAdd: boolean) => {
    if (!name.trim()) return toast(t('food.myFood.typeName'));
    if (!energyIn) return toast(t('food.myFood.typeEnergy'));
    const kcal = Math.round(toKcal(energyIn, inUnit));
    saveMyFood({ id: existing?.id, name: name.trim(), portion: portion.trim(), kcal, protein });
    if (andAdd) {
      addFood({ name: name.trim(), kcal, protein, meal });
      toast(t('food.added', { name: name.trim(), meal: mealName }));
      router.dismissTo('/');
    } else {
      toast(t('food.myFood.saved'));
      router.back();
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (await confirm(t('food.myFood.deleteAsk', { name: existing.name }), t('food.delete'), t('common.cancel'))) {
      deleteMyFood(existing.id);
      router.back();
    }
  };

  return (
    <Screen title={existing ? t('food.myFood.editTitle') : t('food.myFood.title')} back>
      <Card>
        <Field label={t('food.myFood.name')}>
          <Input value={name} onChangeText={setName} placeholder={t('food.myFood.namePlaceholder')} accessibilityLabel={t('food.myFood.name')} maxLength={60} />
        </Field>
        <Field label={t('food.myFood.portion')}>
          <Input value={portion} onChangeText={setPortion} placeholder={t('food.myFood.portionPlaceholder')} accessibilityLabel={t('food.myFood.portion')} maxLength={40} />
        </Field>
        <Field label={t('food.myFood.energy', { unit: inUnit })}>
          <Row>
            <Grow>
              <NumberInput value={energyIn} onChange={setEnergyIn} accessibilityLabel={t('food.myFood.energy', { unit: inUnit })} />
            </Grow>
            {/* Type it just as the label shows it (kJ or kcal). */}
            <Segmented<EnergyUnit>
              value={inUnit}
              onChange={setInUnit}
              options={[
                { value: 'kJ', label: 'kJ' },
                { value: 'kcal', label: 'kcal' },
              ]}
              style={{ width: 130, marginBottom: 0 }}
            />
          </Row>
        </Field>
        <Field label={t('food.myFood.protein')}>
          <NumberInput decimal value={protein} onChange={setProtein} accessibilityLabel={t('food.myFood.protein')} />
        </Field>
        <Txt muted small style={{ marginBottom: space.md }}>
          {t('food.myFood.hint')}
        </Txt>
        <Button title={t('food.myFood.saveAndAdd', { meal: mealName })} icon="add" onPress={() => save(true)} style={{ marginBottom: space.sm }} />
        <Button variant="ghost" title={t('food.myFood.save')} onPress={() => save(false)} />
      </Card>
      {existing && <Button variant="danger" icon="delete" title={t('food.delete')} onPress={remove} />}
    </Screen>
  );
}
