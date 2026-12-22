// The form for your own food (a home-made meal, mom's lasagne...): its name, what one portion is, the
// energy in one portion (typed in kJ or kcal, just as the label shows it) and the protein if you know it.
// Used by "Your own food" on the Food screen, and inside the food search, so a food can be made anywhere.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useEnergy } from '@/lib/names';
import { kcalTo, toKcal } from '@/lib/util';
import type { EnergyUnit, MyFood } from '@/store/types';
import { space } from '@/theme';
import { Field, Grow, Input, NumberInput, Row, Segmented, toast, Txt } from './ui';

export type MyFoodDraft = Pick<MyFood, 'name' | 'portion' | 'kcal' | 'protein'>;

/** `actions` gets `read`: it checks the form and gives the food (or says what's missing and gives null). */
export function MyFoodForm({ start, actions }: { start?: Partial<MyFoodDraft>; actions: (read: () => MyFoodDraft | null) => ReactNode }) {
  const { t } = useTranslation();
  const energy = useEnergy();
  const [name, setName] = useState(start?.name ?? '');
  const [portion, setPortion] = useState(start?.portion ?? '');
  const [energyIn, setEnergyIn] = useState<number | undefined>(start?.kcal ? Math.round(kcalTo(start.kcal, energy.unit)) : undefined);
  const [protein, setProtein] = useState<number | undefined>(start?.protein);
  // Typed just as the label shows it, in kJ or kcal (its own switch).
  const [inUnit, setInUnit] = useState<EnergyUnit>(energy.unit);

  const read = (): MyFoodDraft | null => {
    if (!name.trim()) {
      toast(t('food.myFood.typeName'));
      return null;
    }
    if (!energyIn) {
      toast(t('food.myFood.typeEnergy'));
      return null;
    }
    return { name: name.trim(), portion: portion.trim(), kcal: Math.round(toKcal(energyIn, inUnit)), protein };
  };

  return (
    <>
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
      {actions(read)}
    </>
  );
}
