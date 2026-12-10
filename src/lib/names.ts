// Translated names and formatted values that depend on the user's language and units.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { deviceLocale } from '@/i18n';
import type { Exercise, WorkoutSet } from '@/store/types';
import { useApp } from '@/store/useApp';
import { fmtInt, kcalTo, kgTo, kmTo, toKcal } from './util';

/** Returns a function giving an exercise's name in the current language. */
export function useExName() {
  const { t, i18n } = useTranslation();
  return useCallback(
    (ex: Pick<Exercise, 'id' | 'name' | 'custom'>) => (ex.custom ? ex.name : (t as (k: string, o: object) => string)(`ex.${ex.id}`, { defaultValue: ex.name })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, i18n.language],
  );
}

export const locale = () => deviceLocale();

/** Formats weights and distances in the user's chosen units. */
export function useUnits() {
  const weightUnit = useApp(s => s.settings.weightUnit);
  const distanceUnit = useApp(s => s.settings.distanceUnit);
  const w = useCallback((kg: number) => `${kgTo(kg, weightUnit)} ${weightUnit}`, [weightUnit]);
  const d = useCallback((km: number) => `${kmTo(km, distanceUnit)} ${distanceUnit}`, [distanceUnit]);
  return { weightUnit, distanceUnit, w, d };
}

/** Food energy in the user's chosen unit (kcal or kJ). Values are stored in kcal. */
export function useEnergy() {
  const unit = useApp(s => s.settings.energyUnit) ?? 'kcal';
  /** A stored kcal value as a whole number in the chosen unit. */
  const show = useCallback((kcal: number) => Math.round(kcalTo(kcal, unit)), [unit]);
  /** e.g. "1 250 kJ" */
  const fmt = useCallback((kcal: number) => `${fmtInt(kcalTo(kcal, unit), deviceLocale())} ${unit}`, [unit]);
  /** A typed number in the chosen unit, back to kcal for saving. */
  const fromInput = useCallback((v: number) => toKcal(v, unit), [unit]);
  return { unit, show, fmt, fromInput };
}

/** Short text for one set, e.g. "60 × 8", "BW × 12", "45 s", "5 km · 30 min". */
export function useSetText() {
  const { weightUnit, distanceUnit } = useUnits();
  const { t } = useTranslation();
  return useCallback(
    (kind: Exercise['kind'], s: WorkoutSet, withUnit = false) => {
      switch (kind) {
        case 'weight':
          return `${s.weight ? kgTo(s.weight, weightUnit) : 0}${withUnit ? ' ' + weightUnit : ''} × ${s.reps ?? 0}`;
        case 'bodyweight':
          return `${s.weight ? '+' + kgTo(s.weight, weightUnit) + (withUnit ? ' ' + weightUnit : '') : t('workout.bw')} × ${s.reps ?? 0}`;
        case 'time':
          return `${s.seconds ?? 0} s`;
        case 'cardio':
          return [s.distance ? `${kmTo(s.distance, distanceUnit)} ${distanceUnit}` : '', s.seconds ? `${Math.round(s.seconds / 60)} min` : '']
            .filter(Boolean)
            .join(' · ');
      }
    },
    [weightUnit, distanceUnit, t],
  );
}
