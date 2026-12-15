// ONE SET AT A TIME: the workout view made for the gym. It shows only the set you're on, with big
// buttons, numbers filled in from last time, and the rest timer. Tap Done, put the phone away,
// and it buzzes when it's time for the next set.
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useExName, useSetText, useUnits } from '@/lib/names';
import { askOnTimePermission } from '@/reminders/schedule';
import { useReminders } from '@/reminders/useReminders';
import { clock, kmTo, LB_PER_KG, toKg, toKm } from '@/lib/util';
import type { Exercise, Workout, WorkoutSet } from '@/store/types';
import { findExercise, lastSetsFor, useApp } from '@/store/useApp';
import { useNow, useTimers } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';
import { HowToButton } from './GuideLinks';
import { Icon } from './Icon';
import { Button, Card, NumberInput, Row, toast, Txt } from './ui';

const r2 = (n: number) => Math.round(n * 100) / 100;

/** A number with big − and + buttons either side, easy to hit with sweaty hands. */
function Stepper({ label, value, onChange, step, decimal }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void; step: number; decimal?: boolean }) {
  const { t } = useTranslation();
  const bump = (dir: 1 | -1) => onChange(Math.max(0, r2((value ?? 0) + dir * step)));
  return (
    <View style={st.stepper}>
      <Text style={st.stepLabel}>{label}</Text>
      <View style={st.stepRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('workout.less', { what: label })} onPress={() => bump(-1)} style={({ pressed }) => [st.stepBtn, pressed && st.pressed]}>
          <Icon name="remove" size={26} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <NumberInput decimal={decimal} value={value} onChange={onChange} placeholder="0" accessibilityLabel={label} style={st.stepValue} selectTextOnFocus />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('workout.more', { what: label })} onPress={() => bump(1)} style={({ pressed }) => [st.stepBtn, pressed && st.pressed]}>
          <Icon name="add" size={26} />
        </Pressable>
      </View>
    </View>
  );
}

/** Big round rest countdown with −15 s, +15 s and Skip. */
function RestPanel({ overText }: { overText: string }) {
  const { t } = useTranslation();
  const rest = useTimers(s => s.rest);
  const addRest = useTimers(s => s.addRest);
  const stopRest = useTimers(s => s.stopRest);
  const now = useNow(rest.endAt > 0, 250);
  // Android may hold the pocket buzz back up to a minute unless "Alarms & reminders" is allowed.
  const late = useReminders(s => !s.onTime) && Platform.OS === 'android';
  if (!rest.endAt) return null;
  const left = Math.max(0, (rest.endAt - now) / 1000);
  const over = left <= 0;
  const size = 180;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = over ? 1 : Math.max(0, Math.min(1, 1 - left / rest.total));
  return (
    <Card style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityLiveRegion="polite">
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.accent}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - frac)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        {over ? (
          <Text style={st.restOver} numberOfLines={2} adjustsFontSizeToFit>
            {overText}
          </Text>
        ) : (
          <>
            <Text style={st.restLabel}>{t('workout.resting')}</Text>
            <Text style={st.restTime}>{clock(left)}</Text>
          </>
        )}
      </View>
      {!over && (
        <Row style={{ marginTop: space.md }}>
          <Button variant="ghost" title="−15s" label={`${t('workout.resting')} −15 ${t('common.sec')}`} onPress={() => addRest(-15)} />
          <Button variant="ghost" title="+15s" label={`${t('workout.resting')} +15 ${t('common.sec')}`} onPress={() => addRest(15)} />
          <Button title={t('workout.skipRest')} onPress={stopRest} />
        </Row>
      )}
      <Txt muted small style={{ textAlign: 'center', marginTop: space.md }}>
        {t('workout.pocketHint')}
      </Txt>
      {late && (
        <Button small variant="ghost" icon="timer" title={t('workout.buzzOnTime')} onPress={() => void askOnTimePermission()} style={{ marginTop: space.sm }} />
      )}
    </Card>
  );
}

function SetInputs({ ex, set, onChange }: { ex: Exercise; set: WorkoutSet; onChange: (p: Partial<WorkoutSet>) => void }) {
  const { t } = useTranslation();
  const { weightUnit, distanceUnit } = useUnits();
  const wStep = weightUnit === 'kg' ? 2.5 : 5;
  const weight = (
    <Stepper
      decimal
      label={ex.kind === 'bodyweight' ? t('workout.extraWeight', { unit: weightUnit }) : t('workout.weight', { unit: weightUnit })}
      step={wStep}
      value={set.weight === undefined ? undefined : r2(weightUnit === 'kg' ? set.weight : set.weight * LB_PER_KG)}
      onChange={v => onChange({ weight: v === undefined ? undefined : toKg(v, weightUnit) })}
    />
  );
  const reps = <Stepper label={t('workout.reps')} step={1} value={set.reps} onChange={v => onChange({ reps: v === undefined ? undefined : Math.round(v) })} />;
  if (ex.kind === 'weight')
    return (
      <>
        {weight}
        {reps}
      </>
    );
  if (ex.kind === 'bodyweight')
    return (
      <>
        {reps}
        {weight}
      </>
    );
  if (ex.kind === 'time') return <Stepper label={t('workout.seconds')} step={5} value={set.seconds} onChange={v => onChange({ seconds: v === undefined ? undefined : Math.round(v) })} />;
  return (
    <>
      <Stepper
        decimal
        label={t('workout.distance', { unit: distanceUnit })}
        step={0.5}
        value={set.distance === undefined ? undefined : r2(kmTo(set.distance, distanceUnit))}
        onChange={v => onChange({ distance: v === undefined ? undefined : toKm(v, distanceUnit) })}
      />
      <Stepper
        decimal
        label={t('workout.minutes')}
        step={1}
        value={set.seconds === undefined ? undefined : r2(set.seconds / 60)}
        onChange={v => onChange({ seconds: v === undefined ? undefined : Math.round(v * 60) })}
      />
    </>
  );
}

const hasValues = (kind: Exercise['kind'], s: WorkoutSet) => (kind === 'time' ? !!s.seconds : kind === 'cardio' ? !!(s.distance || s.seconds) : !!s.reps);

export function WorkoutFocus({ w, onSave }: { w: Workout; onSave: () => void }) {
  const { t } = useTranslation();
  const exName = useExName();
  const setText = useSetText();
  const custom = useApp(s => s.customExercises);
  const workouts = useApp(s => s.workouts);
  const restSeconds = useApp(s => s.settings.restSeconds);
  const updateSet = useApp(s => s.updateSet);
  const startRest = useTimers(s => s.startRest);
  const [skipped, setSkipped] = useState<string[]>([]);

  // The set you're on: the first one not done yet (in exercises you haven't skipped).
  const order = w.entries.map((e, ei) => ({ e, ei })).filter(x => !skipped.includes(x.e.id));
  const at = order.map(x => ({ ...x, si: x.e.sets.findIndex(s => !s.done) })).find(x => x.si >= 0);
  const entry = at?.e;
  const ex = entry ? findExercise(entry.exerciseId, custom) : undefined;
  const prev = entry ? lastSetsFor(workouts, entry.exerciseId) : []; // React Compiler memoizes this

  if (!at || !entry || !ex) {
    return (
      <Card style={{ alignItems: 'center' }}>
        <Icon name="trophy" size={44} color={colors.accent} />
        <Txt bold style={{ fontSize: font.title, marginTop: space.sm, textAlign: 'center' }}>
          {t('workout.allDone')}
        </Txt>
        <Txt muted style={{ textAlign: 'center', marginTop: space.xs, marginBottom: space.md }}>
          {t('workout.allDoneHint')}
        </Txt>
        <Button icon="check" title={t('workout.saveWorkout')} onPress={onSave} style={{ alignSelf: 'stretch', minHeight: 60 }} />
        {skipped.length > 0 && <Button variant="ghost" title={t('workout.view.list')} onPress={() => setSkipped([])} style={{ alignSelf: 'stretch', marginTop: space.sm }} />}
      </Card>
    );
  }

  const { ei, si } = at;
  const set = entry.sets[si];
  const last = prev[si] ?? prev[prev.length - 1];
  const exIndex = w.entries.indexOf(entry);

  // What comes after this set.
  const laterEntry = order.slice(order.findIndex(x => x.e === entry) + 1).find(x => x.e.sets.some(s => !s.done));
  const moreSetsHere = entry.sets.some((s, i) => i > si && !s.done);
  const nextName = moreSetsHere ? `${exName(ex)} · ${t('workout.col.set')} ${si + 2}` : laterEntry ? exName(findExercise(laterEntry.e.exerciseId, custom)) : null;

  const done = () => {
    if (!hasValues(ex.kind, set)) {
      if (ex.kind === 'time') return toast(t('workout.typeTimeFirst'));
      if (ex.kind === 'cardio') return toast(t('workout.typeDistanceFirst'));
      return toast(t('workout.typeRepsFirst'));
    }
    updateSet(ei, si, { done: true });
    // The next set of the same exercise gets the same numbers where it has none yet.
    const following = entry.sets[si + 1];
    if (following && !following.done) {
      const fill: Partial<WorkoutSet> = {};
      for (const k of ['weight', 'reps', 'seconds', 'distance'] as const) if (following[k] === undefined && set[k] !== undefined) fill[k] = set[k];
      if (Object.keys(fill).length) updateSet(ei, si + 1, fill);
    }
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (ex.kind !== 'cardio' && (moreSetsHere || laterEntry)) startRest(restSeconds);
  };

  return (
    <>
      <RestPanel overText={si === 0 ? t('workout.restOverExercise') : t('workout.restOverSet')} />
      <Card>
        <Txt muted small>
          {t('workout.where', { e: exIndex + 1, te: w.entries.length, s: si + 1, ts: entry.sets.length })}
        </Txt>
        <Text style={st.exName} numberOfLines={2}>
          {exName(ex)}
        </Text>
        <Txt muted style={{ marginBottom: space.md }}>
          {last ? t('workout.lastTime', { text: setText(ex.kind, last) }) : t('workout.firstTime')}
        </Txt>
        <HowToButton exerciseId={ex.id} name={exName(ex)} />
        <SetInputs ex={ex} set={set} onChange={p => updateSet(ei, si, p)} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('workout.doneSetLabel', { n: si + 1 })}
          onPress={done}
          style={({ pressed }) => [st.doneBtn, pressed && st.pressed]}>
          <Icon name="check" size={30} color={colors.accentInk} />
          <Text style={st.doneText}>{t('workout.doneSet')}</Text>
        </Pressable>
        {nextName && (
          <Txt muted small style={{ textAlign: 'center', marginTop: space.md }}>
            {t('workout.nextUp', { name: nextName })}
          </Txt>
        )}
        {order.length > 1 && (
          <Button small variant="ghost" title={t('workout.skipExercise')} onPress={() => setSkipped(s => [...s, entry.id])} style={{ alignSelf: 'center', marginTop: space.sm }} />
        )}
      </Card>
    </>
  );
}

const st = StyleSheet.create({
  exName: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: space.xs, marginBottom: space.xs },
  stepper: { marginBottom: space.md },
  stepLabel: { color: colors.text2, fontSize: font.small, marginBottom: space.xs, textAlign: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepBtn: { width: 64, height: 64, borderRadius: radius.lg, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  stepValue: { width: '100%', minWidth: 0, minHeight: 64, textAlign: 'center', fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  doneBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 72, borderRadius: radius.xl, backgroundColor: colors.accent, marginTop: space.sm },
  doneText: { color: colors.accentInk, fontSize: 24, fontWeight: '800' },
  restLabel: { color: colors.text2, fontSize: font.small, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  restOver: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center', maxWidth: 140 },
  restTime: { color: colors.text, fontSize: 48, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
