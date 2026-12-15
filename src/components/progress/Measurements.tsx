// Body measurements on Progress: weight, waist, chest, hips, arm and thigh, with how much each changed
// and a chart of the one you tap. Lengths are saved in cm and shown in inches for people who use lb.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LineChart } from '@/components/charts/Charts';
import { Sheet } from '@/components/Sheet';
import { Button, Card, CardTitle, Empty, Field, NumberInput, toast } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useUnits } from '@/lib/names';
import { dayKey, keyToMs, kgTo, shortDate, toKg } from '@/lib/util';
import type { Measure, MeasureKey } from '@/store/types';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';

const KEYS: MeasureKey[] = ['waist', 'chest', 'hips', 'arm', 'thigh'];
const CM_PER_IN = 2.54;
type Which = 'weight' | MeasureKey;

const round1 = (n: number) => Math.round(n * 10) / 10;

export function Measurements() {
  const { t } = useTranslation();
  const loc = deviceLocale();
  const { weightUnit } = useUnits();
  const bodyWeight = useApp(s => s.bodyWeight);
  const measures = useApp(s => s.measures);
  const [which, setWhich] = useState<Which>('weight');
  const [adding, setAdding] = useState(false);
  const lenUnit = weightUnit === 'lb' ? 'in' : 'cm';

  /** Every value of each measurement, oldest first, in the units shown. */
  const series = useMemo(() => {
    const out: Record<Which, { x: number; y: number }[]> = { weight: [], waist: [], chest: [], hips: [], arm: [], thigh: [] };
    for (const b of bodyWeight) out.weight.push({ x: keyToMs(b.date), y: kgTo(b.kg, weightUnit) });
    for (const date of Object.keys(measures ?? {}).sort()) {
      const m = measures[date];
      for (const k of KEYS) if (m[k]) out[k].push({ x: keyToMs(date), y: round1(weightUnit === 'lb' ? m[k]! / CM_PER_IN : m[k]!) });
    }
    return out;
  }, [bodyWeight, measures, weightUnit]);

  const has = (k: Which) => series[k].length > 0;
  const firstAt = Math.min(...(['weight', ...KEYS] as Which[]).filter(has).map(k => series[k][0].x));
  const unitOf = (k: Which) => (k === 'weight' ? weightUnit : lenUnit);
  const anyMeasure = KEYS.some(has);
  const shown = has(which) ? which : (['weight', ...KEYS] as Which[]).find(has) ?? 'weight';
  const pts = series[shown];

  return (
    <Card>
      <CardTitle icon="ruler" right={Number.isFinite(firstAt) ? <Text style={st.right}>{t('measure.since', { date: shortDate(firstAt, loc) })}</Text> : undefined}>
        {t('measure.title')}
      </CardTitle>
      {!anyMeasure && <Empty>{t('measure.none')}</Empty>}
      <View style={st.grid}>
        {(['weight', ...KEYS] as Which[]).filter(k => k === 'weight' || has(k) || !anyMeasure).map(k => {
          const s = series[k];
          const last = s[s.length - 1]?.y;
          const diff = s.length > 1 ? round1(last - s[0].y) : null;
          const label = k === 'weight' ? t('measure.weight') : t(`measure.name.${k}`);
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityState={{ selected: shown === k }}
              accessibilityLabel={`${label}: ${last ?? '—'} ${unitOf(k)}`}
              onPress={() => setWhich(k)}
              style={[st.tile, shown === k && has(k) && st.tileOn]}>
              <Text style={st.val}>{last ?? '—'}</Text>
              <Text style={st.lab} numberOfLines={1}>
                {label} ({unitOf(k)})
              </Text>
              {diff !== null && (
                <Text style={[st.diff, diff === 0 && { color: colors.text2 }]}>
                  {diff === 0 ? t('measure.noChange') : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} ${unitOf(k)}`}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
      {pts.length >= 2 ? (
        <LineChart
          points={pts}
          fmt={v => `${v} ${unitOf(shown)}`}
          dateFmt={ms => shortDate(ms, loc)}
          name={shown === 'weight' ? t('measure.weight') : t(`measure.name.${shown}`)}
          label={shown === 'weight' ? t('measure.weight') : t(`measure.name.${shown}`)}
        />
      ) : (
        anyMeasure && <Empty>{t('measure.needTwo')}</Empty>
      )}
      <Button variant="ghost" icon="add" title={t('measure.add')} onPress={() => setAdding(true)} style={{ marginTop: space.sm }} />
      {adding && <MeasureSheet lenUnit={lenUnit} onClose={() => setAdding(false)} />}
    </Card>
  );
}

function MeasureSheet({ lenUnit, onClose }: { lenUnit: 'cm' | 'in'; onClose: () => void }) {
  const { t } = useTranslation();
  const { weightUnit } = useUnits();
  const today = dayKey();
  const bodyWeight = useApp(s => s.bodyWeight);
  const measures = useApp(s => s.measures);
  const saveMeasure = useApp(s => s.saveMeasure);
  const logBodyWeight = useApp(s => s.logBodyWeight);
  const toShown = (cm?: number) => (cm ? round1(lenUnit === 'in' ? cm / CM_PER_IN : cm) : undefined);
  const lastW = bodyWeight[bodyWeight.length - 1];
  const [weight, setWeight] = useState<number | undefined>(lastW?.date === today ? kgTo(lastW.kg, weightUnit) : undefined);
  const [vals, setVals] = useState<Partial<Record<MeasureKey, number>>>(() => Object.fromEntries(KEYS.map(k => [k, toShown(measures?.[today]?.[k])])));

  const save = () => {
    if (weight && weight > 0) logBodyWeight(toKg(weight, weightUnit));
    const cm: Measure = {};
    for (const k of KEYS) {
      const v = vals[k];
      if (v && v > 0) cm[k] = lenUnit === 'in' ? v * CM_PER_IN : v;
    }
    saveMeasure(cm, today);
    toast(t('measure.saved'));
    onClose();
  };

  return (
    <Sheet
      visible
      tall
      title={t('measure.sheetTitle')}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" title={t('challenges.sheet.cancel')} onPress={onClose} style={{ flex: 1 }} />
          <Button title={t('measure.save')} onPress={save} style={{ flex: 1 }} />
        </>
      }>
      <Text style={[st.hint, { marginBottom: space.md }]}>{t('measure.sheetHint')}</Text>
      <Field label={`${t('measure.weight')} (${weightUnit})`}>
        <NumberInput decimal value={weight} onChange={setWeight} accessibilityLabel={`${t('measure.weight')} (${weightUnit})`} />
      </Field>
      {KEYS.map(k => (
        <Field key={k} label={`${t(`measure.name.${k}`)} (${lenUnit})`}>
          <NumberInput decimal value={vals[k]} onChange={v => setVals(p => ({ ...p, [k]: v }))} placeholder="—" accessibilityLabel={`${t(`measure.name.${k}`)} (${lenUnit})`} />
          <Text style={st.hint}>{t(`measure.where.${k}`)}</Text>
        </Field>
      ))}
    </Sheet>
  );
}

const st = StyleSheet.create({
  right: { color: colors.text2, fontSize: font.small },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2.3%', rowGap: space.xs + 2, marginBottom: space.sm },
  tile: { width: '31.8%', backgroundColor: colors.surface2, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', paddingVertical: space.sm, paddingHorizontal: 4, alignItems: 'center', minHeight: 64 },
  tileOn: { borderColor: colors.accent },
  val: { color: colors.text, fontSize: 17, fontWeight: '800' },
  lab: { color: colors.text2, fontSize: 11 },
  diff: { color: colors.good, fontSize: 11, fontWeight: '700' },
  hint: { color: colors.text2, fontSize: font.small - 1, marginTop: 4 },
});
