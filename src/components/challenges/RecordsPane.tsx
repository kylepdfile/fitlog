// The Records part of the Challenges tab: record goals with how close you are, your records
// (found in your workouts, plus ones you add by hand), and the pop-ups to add both.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { goalStatus, myRecords } from '@/challenges/records';
import { ExercisePicker } from '@/components/ExercisePicker';
import { Icon, type IconName } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { Button, Card, CardTitle, confirm, Empty, Field, IconButton, Input, NumberInput, toast } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useExName, useSetText, useUnits } from '@/lib/names';
import { clock, dayKey, keyToMs, kgTo, kmTo, shortDate, toKg, toKm } from '@/lib/util';
import type { ExerciseKind, RecordGoal, WorkoutSet } from '@/store/types';
import { findExercise, useApp } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';
import { secondsText } from './ChallengesPane';

const KIND_ICON: Record<ExerciseKind, IconName> = { weight: 'workout', bodyweight: 'workout', time: 'bolt', cardio: 'run' };

/** "Bench press 100 kg × 5", "Pull-up 20 reps", "Plank 3 min", "Running 5 km under 25 min" */
export function useGoalText() {
  const { t } = useTranslation();
  const exName = useExName();
  const custom = useApp(s => s.customExercises);
  const { w, d } = useUnits();
  return (g: RecordGoal) => {
    const ex = findExercise(g.exerciseId, custom);
    const what =
      ex.kind === 'weight'
        ? `${w(g.weight ?? 0)} × ${g.reps ?? 1}`
        : ex.kind === 'bodyweight'
          ? `${g.weight ? `+${w(g.weight)} × ` : ''}${g.reps ?? 1} ${t('workout.col.reps').toLowerCase()}`
          : ex.kind === 'time'
            ? secondsText(g.seconds ?? 0)
            : `${d(g.distance ?? 0)}${g.seconds ? ` < ${clock(g.seconds)}` : ''}`;
    return `${exName(ex)} ${what}`;
  };
}

/** What's left to reach a goal: "15 kg to go", "4 reps to go", "2:40 to go". */
function toGo(kind: ExerciseKind, g: RecordGoal, best: WorkoutSet | undefined, w: (kg: number) => string, d: (km: number) => string, repsWord: string) {
  if (!best) return null;
  if (kind === 'weight' || (kind === 'bodyweight' && g.weight)) return w(Math.max(0, (g.weight ?? 0) - (best.weight ?? 0)));
  if (kind === 'bodyweight') return `${Math.max(0, (g.reps ?? 0) - (best.reps ?? 0))} ${repsWord}`;
  if (kind === 'time') return secondsText(Math.max(0, (g.seconds ?? 0) - (best.seconds ?? 0)));
  if ((best.distance ?? 0) < (g.distance ?? 0)) return d((g.distance ?? 0) - (best.distance ?? 0));
  return g.seconds && best.seconds ? clock(best.seconds - g.seconds) : null;
}

function useBestText() {
  const setText = useSetText();
  const { d } = useUnits();
  return (kind: ExerciseKind, s: WorkoutSet) => (kind === 'cardio' ? [s.distance ? d(s.distance) : '', s.seconds ? clock(s.seconds) : ''].filter(Boolean).join(' · ') : setText(kind, s, true));
}

export function RecordsPane() {
  const { t } = useTranslation();
  const loc = deviceLocale();
  const now = useNow(true, 60_000);
  const exName = useExName();
  const goalText = useGoalText();
  const bestText = useBestText();
  const { w, d } = useUnits();
  const workouts = useApp(s => s.workouts);
  const custom = useApp(s => s.customExercises);
  const goals = useApp(s => s.recordGoals);
  const hand = useApp(s => s.handRecords);
  const delGoal = useApp(s => s.deleteRecordGoal);
  const delHand = useApp(s => s.deleteHandRecord);
  const [sheet, setSheet] = useState<'goal' | 'hand' | null>(null);
  const kindOf = useMemo(() => (id: string) => findExercise(id, custom).kind, [custom]);
  const repsWord = t('workout.col.reps').toLowerCase();

  const goalList = useMemo(
    () =>
      (goals ?? [])
        .map(g => ({ g, kind: kindOf(g.exerciseId), s: goalStatus(g, kindOf(g.exerciseId), workouts) }))
        .sort((a, b) => Number(a.s.done) - Number(b.s.done) || b.g.createdAt - a.g.createdAt),
    [goals, kindOf, workouts],
  );
  const records = useMemo(() => {
    const auto = myRecords(workouts, kindOf, now).map(r => ({
      key: r.exerciseId,
      name: exName(findExercise(r.exerciseId, custom)),
      value: bestText(kindOf(r.exerciseId), r.best.set),
      at: r.best.date,
      fresh: r.fresh,
      handId: null as string | null,
    }));
    const mine = (hand ?? []).map(h => ({ key: 'h' + h.id, name: h.what, value: h.result, at: keyToMs(h.date), fresh: false, handId: h.id }));
    return [...auto, ...mine].sort((a, b) => b.at - a.at);
  }, [workouts, kindOf, now, hand, exName, custom, bestText]);

  return (
    <>
      <Card>
        <CardTitle icon="star">{t('records.goals')}</CardTitle>
        {goalList.length === 0 && <Empty>{t('records.noGoals')}</Empty>}
        {goalList.map(({ g, kind, s }) => {
          const left = toGo(kind, g, s.best, w, d, repsWord);
          const sub = s.done
            ? t('records.doneOn', { date: shortDate(keyToMs(s.doneOn!), loc) })
            : s.best
              ? [t('records.bestNow', { best: bestText(kind, s.best) }), left && t('records.toGo', { n: left })].filter(Boolean).join(' · ')
              : t('records.noBestYet');
          return (
            <Pressable
              key={g.id}
              style={st.item}
              accessibilityHint={t('challenges.delete')}
              onLongPress={async () => {
                if (await confirm(t('records.deleteGoalAsk', { goal: goalText(g) }), t('challenges.delete'), t('common.cancel'))) delGoal(g.id);
              }}>
              <View style={st.itemHead}>
                <View style={[st.ico, s.done && st.icoDone]}>
                  <Icon name={s.done ? 'check' : KIND_ICON[kind]} size={22} color={s.done ? colors.good : colors.accent} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.name}>{goalText(g)}</Text>
                  <Text style={st.sub}>{sub}</Text>
                </View>
              </View>
              <View style={st.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(s.progress * 100) }}>
                <View style={[st.fill, { width: `${Math.round(s.progress * 100)}%` }, s.done && { backgroundColor: colors.good }]} />
              </View>
            </Pressable>
          );
        })}
        <Button icon="add" title={t('records.setGoal')} onPress={() => setSheet('goal')} style={{ marginTop: space.sm }} />
      </Card>

      <Card>
        <CardTitle icon="trophy" right={<Text style={st.right}>{t('records.mineHint')}</Text>}>
          {t('records.mine')}
        </CardTitle>
        {records.length === 0 && <Empty>{t('records.noRecords')}</Empty>}
        {records.map(r => (
          <Pressable
            key={r.key}
            style={st.rec}
            disabled={!r.handId}
            onLongPress={async () => {
              if (r.handId && (await confirm(t('records.deleteHandAsk', { what: r.name }), t('challenges.delete'), t('common.cancel')))) delHand(r.handId);
            }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                <Text style={st.name} numberOfLines={1}>
                  {r.name}
                </Text>
                {r.fresh && (
                  <View style={st.newTag}>
                    <Text style={st.newText}>{t('records.new')}</Text>
                  </View>
                )}
              </View>
              {r.handId && <Text style={st.sub}>{t('records.byHand')}</Text>}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={st.value}>{r.value}</Text>
              <Text style={st.sub}>{shortDate(r.at, loc)}</Text>
            </View>
          </Pressable>
        ))}
        <Button variant="ghost" title={t('records.addByHand')} onPress={() => setSheet('hand')} style={{ marginTop: space.sm }} />
      </Card>

      {sheet === 'goal' && <GoalSheet onClose={() => setSheet(null)} />}
      {sheet === 'hand' && <HandSheet onClose={() => setSheet(null)} />}
    </>
  );
}

function GoalSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const loc = deviceLocale();
  const exName = useExName();
  const goalText = useGoalText();
  const bestText = useBestText();
  const { weightUnit, distanceUnit } = useUnits();
  const workouts = useApp(s => s.workouts);
  const custom = useApp(s => s.customExercises);
  const save = useApp(s => s.saveRecordGoal);
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [picking, setPicking] = useState(true);
  const [weight, setWeight] = useState<number | undefined>(undefined);
  const [reps, setReps] = useState<number | undefined>(undefined);
  const [seconds, setSeconds] = useState<number | undefined>(undefined);
  const [distance, setDistance] = useState<number | undefined>(undefined);
  const [minutes, setMinutes] = useState<number | undefined>(undefined);
  const ex = exerciseId ? findExercise(exerciseId, custom) : null;
  const kindOf = (id: string) => findExercise(id, custom).kind;
  const [records] = useState(() => myRecords(workouts, kindOf));
  const best = exerciseId ? records.find(r => r.exerciseId === exerciseId) : undefined;

  const pick = (id: string) => {
    setExerciseId(id);
    const kind = findExercise(id, custom).kind;
    const b = records.find(r => r.exerciseId === id)?.best.set;
    // Start one step above your best.
    if (kind === 'weight') {
      setWeight(b?.weight ? Math.ceil((kgTo(b.weight, weightUnit) + (weightUnit === 'kg' ? 5 : 10)) / 5) * 5 : undefined);
      setReps(b?.reps ?? 5);
    } else if (kind === 'bodyweight') {
      setReps(b?.reps ? b.reps + 5 : 10);
      setWeight(undefined);
    } else if (kind === 'time') setSeconds(b?.seconds ? Math.ceil((b.seconds + 30) / 30) * 30 : 60);
    else {
      setDistance(b?.distance ? kmTo(b.distance, distanceUnit) : 5);
      setMinutes(b?.seconds ? Math.max(1, Math.floor(b.seconds / 60) - 2) : undefined);
    }
  };

  const goal = (): Omit<RecordGoal, 'id' | 'createdAt' | 'updatedAt'> | null => {
    if (!ex) return null;
    if (ex.kind === 'weight') return weight && reps ? { exerciseId: ex.id, weight: toKg(weight, weightUnit), reps } : null;
    if (ex.kind === 'bodyweight') return reps ? { exerciseId: ex.id, reps, ...(weight ? { weight: toKg(weight, weightUnit) } : {}) } : null;
    if (ex.kind === 'time') return seconds ? { exerciseId: ex.id, seconds } : null;
    return distance ? { exerciseId: ex.id, distance: toKm(distance, distanceUnit), ...(minutes ? { seconds: Math.round(minutes * 60) } : {}) } : null;
  };
  const done = () => {
    const g = goal();
    if (!g) return toast(t('records.goalSheet.need'));
    save(g);
    toast(t('records.goalSheet.saved', { goal: goalText({ ...g, id: '', createdAt: 0, updatedAt: 0 }) }));
    onClose();
  };

  return (
    <Sheet
      visible
      title={t('records.goalSheet.title')}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" title={t('challenges.sheet.cancel')} onPress={onClose} style={{ flex: 1 }} />
          <Button title={t('records.goalSheet.save')} onPress={done} style={{ flex: 1 }} />
        </>
      }>
      <Field label={t('records.goalSheet.exercise')}>
        <Button variant="ghost" icon="workout" title={ex ? exName(ex) : t('challenges.sheet.pickExercise')} onPress={() => setPicking(true)} />
      </Field>
      {ex && (
        <>
          <View style={st.note}>
            <Text style={st.noteText}>
              {best ? t('records.goalSheet.yourBest', { best: bestText(ex.kind, best.best.set), date: shortDate(best.best.date, loc) }) : t('records.goalSheet.noBest')}
            </Text>
          </View>
          <View style={st.two}>
            {ex.kind === 'weight' && (
              <Field label={t('records.goalSheet.weight', { unit: weightUnit })}>
                <NumberInput decimal value={weight} onChange={setWeight} accessibilityLabel={t('records.goalSheet.weight', { unit: weightUnit })} />
              </Field>
            )}
            {(ex.kind === 'weight' || ex.kind === 'bodyweight') && (
              <Field label={t('records.goalSheet.reps')}>
                <NumberInput value={reps} onChange={setReps} accessibilityLabel={t('records.goalSheet.reps')} />
              </Field>
            )}
            {ex.kind === 'bodyweight' && (
              <Field label={t('records.goalSheet.extraWeight', { unit: weightUnit })}>
                <NumberInput decimal value={weight} onChange={setWeight} accessibilityLabel={t('records.goalSheet.extraWeight', { unit: weightUnit })} />
              </Field>
            )}
            {ex.kind === 'time' && (
              <Field label={t('records.goalSheet.seconds')}>
                <NumberInput value={seconds} onChange={setSeconds} accessibilityLabel={t('records.goalSheet.seconds')} />
              </Field>
            )}
            {ex.kind === 'cardio' && (
              <>
                <Field label={t('records.goalSheet.distance', { unit: distanceUnit })}>
                  <NumberInput decimal value={distance} onChange={setDistance} accessibilityLabel={t('records.goalSheet.distance', { unit: distanceUnit })} />
                </Field>
                <Field label={t('records.goalSheet.minutes')}>
                  <NumberInput decimal value={minutes} onChange={setMinutes} accessibilityLabel={t('records.goalSheet.minutes')} />
                </Field>
              </>
            )}
          </View>
          <Text style={st.sub}>{t('records.goalSheet.hint')}</Text>
        </>
      )}
      <ExercisePicker visible={picking} onClose={() => setPicking(false)} onPick={pick} />
    </Sheet>
  );
}

function HandSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const loc = deviceLocale();
  const save = useApp(s => s.saveHandRecord);
  const [what, setWhat] = useState('');
  const [result, setResult] = useState('');
  const [daysAgo, setDaysAgo] = useState(0);
  const date = (() => {
    const x = new Date();
    x.setDate(x.getDate() - daysAgo);
    return dayKey(x);
  })();
  const done = () => {
    if (!what.trim() || !result.trim()) return toast(t('records.handSheet.need'));
    save({ what: what.trim(), result: result.trim(), date });
    toast(t('records.handSheet.saved'));
    onClose();
  };
  return (
    <Sheet
      visible
      title={t('records.handSheet.title')}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" title={t('challenges.sheet.cancel')} onPress={onClose} style={{ flex: 1 }} />
          <Button title={t('records.handSheet.save')} onPress={done} style={{ flex: 1 }} />
        </>
      }>
      <Text style={[st.sub, { marginBottom: space.md }]}>{t('records.handSheet.hint')}</Text>
      <Field label={t('records.handSheet.what')}>
        <Input value={what} onChangeText={setWhat} placeholder={t('records.handSheet.whatPh')} maxLength={50} accessibilityLabel={t('records.handSheet.what')} />
      </Field>
      <Field label={t('records.handSheet.result')}>
        <Input value={result} onChangeText={setResult} placeholder={t('records.handSheet.resultPh')} maxLength={30} accessibilityLabel={t('records.handSheet.result')} />
      </Field>
      <Field label={t('records.handSheet.date')}>
        <View style={st.dateRow}>
          <IconButton icon="left" label={t('records.handSheet.dayBefore')} onPress={() => setDaysAgo(n => n + 1)} />
          <Text style={st.dateText}>{shortDate(keyToMs(date), loc)}</Text>
          {daysAgo > 0 && <IconButton icon="chevron" label={t('records.handSheet.dayAfter')} onPress={() => setDaysAgo(n => Math.max(0, n - 1))} />}
        </View>
      </Field>
    </Sheet>
  );
}

const st = StyleSheet.create({
  right: { color: colors.text2, fontSize: font.small, flexShrink: 1 },
  item: { paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  ico: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(255,122,61,0.16)', alignItems: 'center', justifyContent: 'center' },
  icoDone: { backgroundColor: 'rgba(83,197,86,0.16)' },
  name: { color: colors.text, fontSize: font.body, fontWeight: '700', flexShrink: 1 },
  sub: { color: colors.text2, fontSize: font.small, marginTop: 2 },
  value: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surface2, overflow: 'hidden', marginTop: space.sm },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.accent },
  rec: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm + 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, minHeight: 48 },
  newTag: { backgroundColor: '#ffb088', borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1 },
  newText: { color: colors.accentInk, fontSize: 11, fontWeight: '800' },
  note: { backgroundColor: colors.surface2, borderRadius: radius.md, padding: space.md, marginBottom: space.md },
  noteText: { color: colors.text, fontSize: font.small + 1 },
  two: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dateText: { color: colors.text, fontSize: font.body, fontWeight: '700', minWidth: 90, textAlign: 'center' },
});
