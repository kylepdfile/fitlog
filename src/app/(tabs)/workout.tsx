// WORKOUT: log the workout in progress (sets, reps, weight, time, distance), or start one and see your history.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExercisePicker } from '@/components/ExercisePicker';
import { GuideInfo } from '@/components/GuideLinks';
import { Icon } from '@/components/Icon';
import { Button, Card, CardTitle, confirm, Empty, Grow, IconButton, Input, NumberInput, Row, Screen, SectionTitle, Segmented, toast, Txt } from '@/components/ui';
import { WorkoutFocus } from '@/components/WorkoutFocus';
import { deviceLocale } from '@/i18n';
import { useExName, useSetText, useUnits } from '@/lib/names';
import { clock, compact, kgTo, kmTo, LB_PER_KG, shortDate, toKg, toKm } from '@/lib/util';
import { newEntry, useStartWorkout } from '@/lib/workouts';
import { countNewBests } from '@/store/stats';
import type { Exercise, Workout, WorkoutEntry, WorkoutSet } from '@/store/types';
import { findExercise, lastSetsFor, useApp, workoutVolume } from '@/store/useApp';
import { useNow, useTimers } from '@/timers/useTimers';
import { colors, font, photoTextShadow, radius, space } from '@/theme';

const r2 = (n: number) => Math.round(n * 100) / 100;

// ---------- One row of a set ----------
function SetRow({ ex, set, prev, ei, si }: { ex: Exercise; set: WorkoutSet; prev?: WorkoutSet; ei: number; si: number }) {
  const { t } = useTranslation();
  const { weightUnit, distanceUnit } = useUnits();
  const setText = useSetText();
  const updateSet = useApp(s => s.updateSet);
  const restSeconds = useApp(s => s.settings.restSeconds);
  const startRest = useTimers(s => s.startRest);
  const n = si + 1;

  const toggle = () => {
    if (!set.done) {
      if ((ex.kind === 'weight' || ex.kind === 'bodyweight') && !set.reps) return toast(t('workout.typeRepsFirst'));
      if (ex.kind === 'time' && !set.seconds) return toast(t('workout.typeTimeFirst'));
      if (ex.kind === 'cardio' && !set.distance && !set.seconds) return toast(t('workout.typeDistanceFirst'));
    }
    updateSet(ei, si, { done: !set.done });
    if (!set.done && ex.kind !== 'cardio') startRest(restSeconds);
  };

  const weightBox = (
    <NumberInput
      decimal
      style={st.cell}
      value={set.weight === undefined ? undefined : r2(weightUnit === 'kg' ? set.weight : set.weight * LB_PER_KG)}
      onChange={v => updateSet(ei, si, { weight: v === undefined ? undefined : toKg(v, weightUnit) })}
      placeholder="0"
      accessibilityLabel={`${t('workout.col.set')} ${n} ${weightUnit}`}
    />
  );
  const repsBox = (
    <NumberInput
      style={st.cell}
      value={set.reps}
      onChange={v => updateSet(ei, si, { reps: v === undefined ? undefined : Math.round(v) })}
      placeholder="0"
      accessibilityLabel={`${t('workout.col.set')} ${n} ${t('workout.col.reps')}`}
    />
  );

  return (
    <View style={[st.tr, set.done && st.trDone]}>
      <Text style={[st.td, st.num]}>{n}</Text>
      <Text style={[st.td, st.prev]} numberOfLines={1}>
        {prev ? setText(ex.kind, prev) : '–'}
      </Text>
      {(ex.kind === 'weight' || ex.kind === 'bodyweight') && (
        <>
          <View style={st.inCol}>{weightBox}</View>
          <View style={st.inCol}>{repsBox}</View>
        </>
      )}
      {ex.kind === 'time' && (
        <View style={[st.inCol, { flex: 2 }]}>
          <NumberInput
            style={st.cell}
            value={set.seconds}
            onChange={v => updateSet(ei, si, { seconds: v === undefined ? undefined : Math.round(v) })}
            placeholder="0"
            accessibilityLabel={`${t('workout.col.set')} ${n} ${t('workout.col.time')}`}
          />
        </View>
      )}
      {ex.kind === 'cardio' && (
        <>
          <View style={st.inCol}>
            <NumberInput
              decimal
              style={st.cell}
              value={set.distance === undefined ? undefined : r2(kmTo(set.distance, distanceUnit))}
              onChange={v => updateSet(ei, si, { distance: v === undefined ? undefined : toKm(v, distanceUnit) })}
              placeholder="0"
              accessibilityLabel={`${t('workout.col.set')} ${n} ${distanceUnit}`}
            />
          </View>
          <View style={st.inCol}>
            <NumberInput
              decimal
              style={st.cell}
              value={set.seconds === undefined ? undefined : r2(set.seconds / 60)}
              onChange={v => updateSet(ei, si, { seconds: v === undefined ? undefined : Math.round(v * 60) })}
              placeholder="0"
              accessibilityLabel={`${t('workout.col.set')} ${n} ${t('workout.col.minutes')}`}
            />
          </View>
        </>
      )}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: set.done }}
        accessibilityLabel={`${t('workout.col.set')} ${n} ${t('common.done')}`}
        onPress={toggle}
        style={[st.check, set.done && st.checkOn]}>
        <Icon name="check" size={20} color={set.done ? colors.goodInk : colors.text2} />
      </Pressable>
    </View>
  );
}

function EntryCard({ entry, ei }: { entry: WorkoutEntry; ei: number }) {
  const { t } = useTranslation();
  const exName = useExName();
  const { weightUnit, distanceUnit } = useUnits();
  const custom = useApp(s => s.customExercises);
  const workouts = useApp(s => s.workouts);
  const addSet = useApp(s => s.addSet);
  const removeSet = useApp(s => s.removeSet);
  const removeEntry = useApp(s => s.removeEntry);
  const ex = findExercise(entry.exerciseId, custom);
  const prev = useMemo(() => lastSetsFor(workouts, entry.exerciseId), [workouts, entry.exerciseId]);
  const cols =
    ex.kind === 'weight'
      ? [weightUnit, t('workout.col.reps')]
      : ex.kind === 'bodyweight'
        ? [t('workout.col.extra', { unit: weightUnit }), t('workout.col.reps')]
        : ex.kind === 'time'
          ? [t('workout.col.time')]
          : [t('workout.col.distance', { unit: distanceUnit }), t('workout.col.minutes')];

  const remove = async () => {
    if (entry.sets.some(s => s.done) && !(await confirm(t('workout.removeExerciseConfirm', { name: exName(ex) }), t('common.delete'), t('common.cancel')))) return;
    removeEntry(ei);
  };

  return (
    <Card>
      <CardTitle
        right={
          <>
            <GuideInfo exerciseId={ex.id} name={exName(ex)} />
            <IconButton icon="delete" size={20} color={colors.text2} label={`${t('common.delete')} ${exName(ex)}`} onPress={remove} />
          </>
        }>
        {exName(ex)}
      </CardTitle>
      <View style={st.tr}>
        <Text style={[st.th, st.num]}>{t('workout.col.set')}</Text>
        <Text style={[st.th, st.prev]}>{t('workout.col.last')}</Text>
        {cols.map(c => (
          <Text key={c} style={[st.th, st.inCol, cols.length === 1 && { flex: 2 }]}>
            {c}
          </Text>
        ))}
        <View style={{ width: 44 }} />
      </View>
      {entry.sets.map((s, si) => (
        <SetRow key={si} ex={ex} set={s} prev={prev[si]} ei={ei} si={si} />
      ))}
      <Row style={{ marginTop: space.sm }}>
        <Button small variant="ghost" title={t('workout.addSet')} onPress={() => addSet(ei)} />
        {entry.sets.length > 1 && <Button small variant="ghost" title={t('workout.removeSet')} onPress={() => removeSet(ei)} />}
      </Row>
    </Card>
  );
}

/** Sets that have numbers filled in but aren't ticked off yet. */
const readyNotTicked = (w: Workout, custom: Exercise[]) =>
  w.entries.reduce((n, e) => {
    const kind = findExercise(e.exerciseId, custom).kind;
    return n + e.sets.filter(s => !s.done && (kind === 'time' ? !!s.seconds : kind === 'cardio' ? !!(s.distance || s.seconds) : !!s.reps)).length;
  }, 0);

function ActiveWorkout({ w }: { w: Workout }) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);
  const rename = useApp(s => s.renameActive);
  const addEntry = useApp(s => s.addEntry);
  const finish = useApp(s => s.finishWorkout);
  const cancel = useApp(s => s.cancelWorkout);
  const markAllDone = useApp(s => s.markAllDone);
  const view = useApp(s => s.settings.workoutView) ?? 'focus';
  const setSetting = useApp(s => s.setSetting);
  const custom = useApp(s => s.customExercises);
  const stopRest = useTimers(s => s.stopRest);
  const begin = useApp(s => s.beginWorkout);
  const now = useNow(true, 1000);
  const done = w.entries.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  const ready = readyNotTicked(w, custom);
  const notStarted = w.started === false;
  const hoursIn = notStarted ? 0 : Math.floor((now - w.start) / 3_600_000);

  const onFinish = () => {
    // Read fresh: "Yes, save my workout" ticks sets off just before this runs.
    const { workouts, customExercises, active } = useApp.getState();
    if (!active) return;
    const doneNow = active.entries.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
    if (!doneNow) return toast(t('workout.nothingDone'));
    const kindOf = (id: string) => findExercise(id, customExercises).kind;
    const newBests = countNewBests(workouts, active, kindOf);
    const res = finish(newBests);
    if (!res) return;
    stopRest();
    const sets = t('common.set', { count: res.sets });
    toast(res.newBests ? t('workout.savedBests', { count: res.newBests, sets }) : t('workout.saved', { sets }));
  };
  const asPlanned = () => {
    markAllDone();
    onFinish();
  };
  const onCancel = async () => {
    if (!(await confirm(t('workout.cancelConfirm'), t('workout.cancelWorkout'), t('common.no')))) return;
    cancel();
    stopRest();
  };

  return (
    <>
      <Row style={{ marginBottom: space.md }}>
        <Grow>
          <Input value={w.name} onChangeText={rename} accessibilityLabel={t('workout.defaultName')} style={{ fontWeight: '700', fontSize: font.title }} />
        </Grow>
        <Txt style={{ fontVariant: ['tabular-nums'], color: colors.onPhoto, ...photoTextShadow }}>
          {notStarted ? t('workout.notStarted') : clock((now - w.start) / 1000)}
        </Txt>
      </Row>
      {notStarted && (
        <Card>
          <CardTitle icon="play">{t('workout.readyTitle')}</CardTitle>
          <Txt muted style={{ marginBottom: space.md }}>
            {w.entries.length ? t('workout.readyHint') : t('workout.readyHintEmpty')}
          </Txt>
          <Button icon="play" title={t('workout.startNow')} onPress={begin} style={{ minHeight: 60 }} />
        </Card>
      )}
      {hoursIn >= 3 && (
        <Card>
          <CardTitle icon="timer">{t('workout.forgotTitle')}</CardTitle>
          <Txt muted style={{ marginBottom: space.md }}>
            {t('workout.forgotHint', { count: hoursIn })}
          </Txt>
          <Row>
            {done > 0 && <Button title={t('workout.forgotSave')} onPress={onFinish} style={{ flex: 1 }} />}
            <Button variant="ghost" title={t('workout.forgotDelete')} onPress={onCancel} style={{ flex: 1 }} />
          </Row>
        </Card>
      )}
      {w.entries.length > 0 && !notStarted && (
        <Segmented<'focus' | 'list'>
          value={view}
          onChange={v => setSetting('workoutView', v)}
          options={[
            { value: 'focus', label: t('workout.view.focus') },
            { value: 'list', label: t('workout.view.list') },
          ]}
        />
      )}
      {w.entries.length === 0 && (
        <Card>
          <Empty>{t('workout.noExercises')}</Empty>
        </Card>
      )}
      {view === 'focus' && w.entries.length > 0 && !notStarted ? (
        <WorkoutFocus w={w} onSave={onFinish} />
      ) : (
        w.entries.map((e, i) => <EntryCard key={e.id} entry={e} ei={i} />)
      )}
      <Button variant="ghost" icon="add" title={t('workout.addExercise')} onPress={() => setPicking(true)} style={{ marginBottom: space.md }} />
      {ready > 0 && !notStarted && (
        <Card>
          <CardTitle icon="check">{t('workout.planned')}</CardTitle>
          <Txt muted style={{ marginBottom: space.md }}>
            {t('workout.plannedHint')}
          </Txt>
          <Button icon="check" title={t('workout.plannedYes')} onPress={asPlanned} />
        </Card>
      )}
      {done > 0 && <Button variant="ghost" title={t('workout.finish', { sets: t('common.set', { count: done }) })} onPress={onFinish} style={{ marginBottom: space.sm }} />}
      <Button variant="danger" title={t('workout.cancelWorkout')} onPress={onCancel} />
      <ExercisePicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={id => addEntry(newEntry(findExercise(id, useApp.getState().customExercises)))}
      />
    </>
  );
}

// ---------- Not training: start buttons + history ----------
function PlanDayPicker({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const plans = useApp(s => s.plans);
  const custom = useApp(s => s.customExercises);
  const exName = useExName();
  const { startPlanDay } = useStartWorkout();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={st.backdrop}>
        <View style={[st.sheet, { paddingBottom: insets.bottom + space.md }]}>
          <Row style={{ marginBottom: space.sm }}>
            <Grow>
              <Text style={st.sheetTitle}>{t('plans.choosePlanDay')}</Text>
            </Grow>
            <IconButton icon="close" label={t('common.close')} onPress={onClose} />
          </Row>
          <ScrollView>
            <Txt muted small style={{ marginBottom: space.sm }}>
              {t('plans.pickIntro')}
            </Txt>
            {plans.length === 0 && <Empty>{t('plans.noPlans')}</Empty>}
            {plans.map(p => (
              <View key={p.id}>
                <SectionTitle>{p.name}</SectionTitle>
                {p.days
                  .filter(d => d.items.length)
                  .map(d => (
                    <Pressable
                      key={d.id}
                      accessibilityRole="button"
                      onPress={() => {
                        onClose();
                        startPlanDay(p.id, d.id);
                      }}
                      style={({ pressed }) => [st.pickRow, pressed && { backgroundColor: colors.surface2 }]}>
                      <Grow>
                        <Txt bold>{d.name}</Txt>
                        <Txt muted small numberOfLines={2}>
                          {d.items.map(it => exName(findExercise(it.exerciseId, custom))).join(', ')}
                        </Txt>
                      </Grow>
                      <Icon name="chevron" size={18} color={colors.text2} />
                    </Pressable>
                  ))}
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function HistoryCard({ w }: { w: Workout }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const exName = useExName();
  const setText = useSetText();
  const { weightUnit } = useUnits();
  const custom = useApp(s => s.customExercises);
  const del = useApp(s => s.deleteWorkout);
  const sets = w.entries.reduce((n, e) => n + e.sets.length, 0);
  const minutes = Math.max(1, Math.round(((w.end ?? w.start) - w.start) / 60000));
  const vol = workoutVolume(w);
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(o => !o)}>
        <Row>
          <Grow>
            <Txt bold>{w.name}</Txt>
            <Txt muted small>
              {t('workout.summary', { date: shortDate(w.end ?? w.start, deviceLocale()), min: minutes, sets: t('common.set', { count: sets }), volume: vol ? `${compact(kgTo(vol, weightUnit))} ${weightUnit}` : '–' })}
            </Txt>
          </Grow>
          <Icon name="chevron" size={18} color={colors.text2} />
        </Row>
      </Pressable>
      {open && (
        <View style={{ marginTop: space.md }}>
          {w.entries.map(e => {
            const ex = findExercise(e.exerciseId, custom);
            return (
              <View key={e.id} style={{ marginBottom: space.sm }}>
                <Txt bold>{exName(ex)}</Txt>
                <Txt muted small>
                  {e.sets.map(s => setText(ex.kind, s)).join('  ·  ')}
                </Txt>
              </View>
            );
          })}
          <Button
            small
            variant="danger"
            title={t('workout.deleteWorkout')}
            onPress={async () => {
              if (await confirm(t('workout.deleteConfirm'), t('common.delete'), t('common.cancel'))) del(w.id);
            }}
            style={{ alignSelf: 'flex-start', marginTop: space.sm }}
          />
        </View>
      )}
    </Card>
  );
}

function StartAndHistory() {
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState(false);
  const workouts = useApp(s => s.workouts);
  const plans = useApp(s => s.plans);
  const currentPlan = useApp(s => s.currentPlan);
  const { startPlanDay, startEmpty } = useStartWorkout();
  const plan = plans.find(p => p.id === currentPlan?.planId);
  const next = plan?.days[Math.min(currentPlan?.dayIndex ?? 0, plan.days.length - 1)];
  const history = useMemo(() => workouts.slice().reverse(), [workouts]);
  return (
    <>
      <Card>
        <CardTitle icon="play">{t('workout.startTitle')}</CardTitle>
        {plan && next && next.items.length > 0 && (
          <Button title={t('workout.nextInPlan', { name: next.name })} onPress={() => startPlanDay(plan.id, next.id)} style={{ marginBottom: space.sm }} />
        )}
        <Row>
          <Button variant="ghost" title={t('workout.choosePlanDay')} onPress={() => setChoosing(true)} style={{ flex: 1 }} />
          <Button variant="ghost" title={t('workout.emptyWorkout')} onPress={startEmpty} style={{ flex: 1 }} />
        </Row>
      </Card>
      <SectionTitle>{t('workout.history')}</SectionTitle>
      {history.length === 0 ? (
        <Card>
          <Empty>{t('workout.noHistory')}</Empty>
        </Card>
      ) : (
        history.map(w => <HistoryCard key={w.id} w={w} />)
      )}
      <PlanDayPicker visible={choosing} onClose={() => setChoosing(false)} />
    </>
  );
}

export default function WorkoutScreen() {
  const { t } = useTranslation();
  const active = useApp(s => s.active);
  return (
    <Screen
      title={t('tabs.workout')}
      gym
      right={<Button small variant="ghost" icon="timer" title={t('tabs.timer')} label={t('timer.open')} onPress={() => router.push('/timer')} />}>
      {active ? <ActiveWorkout w={active} /> : <StartAndHistory />}
    </Screen>
  );
}

const st = StyleSheet.create({
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, borderRadius: radius.sm },
  trDone: { backgroundColor: 'rgba(83,197,86,0.08)' },
  th: { color: colors.text2, fontSize: font.small - 1, textAlign: 'center' },
  td: { color: colors.text, fontSize: font.body, textAlign: 'center' },
  num: { width: 30, color: colors.text2 },
  prev: { flex: 1.3, color: colors.text2, fontSize: font.small - 1 },
  inCol: { flex: 1 },
  cell: { textAlign: 'center', paddingHorizontal: 4, minHeight: 42, fontVariant: ['tabular-nums'] },
  check: { width: 44, height: 42, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.good, borderColor: colors.good },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 640, maxHeight: '80%', backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg },
  sheetTitle: { color: colors.text, fontSize: font.title + 2, fontWeight: '800' },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.xs, borderRadius: radius.sm },
});
