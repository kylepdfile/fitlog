// The Challenges part of the Challenges tab: your challenges with their progress, the finished ones,
// and the pop-up to start a new one (ready-made or your own).
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addDays, fromPreset, PRESETS, splitChallenges, type ChallengeStatus, type Preset, type PresetId } from '@/challenges/challenges';
import { ExercisePicker } from '@/components/ExercisePicker';
import { Icon, type IconName } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { Button, Card, CardTitle, confirm, Empty, Field, IconButton, Input, NumberInput, Segmented, toast } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useExName } from '@/lib/names';
import { dayKey, fmtInt, keyToMs, shortDate } from '@/lib/util';
import { askNotificationPermission } from '@/reminders/schedule';
import type { Challenge, ChallengeKind } from '@/store/types';
import { findExercise, useApp } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';

const KIND_ICON: Record<ChallengeKind, IconName> = { steps: 'steps', workouts: 'calendar', reps: 'workout', tick: 'check', protein: 'food', water: 'water' };
const PRESET_ICON: Record<Preset['icon'], IconName> = { fire: 'fire', steps: 'steps', workout: 'workout', water: 'water', food: 'food', bolt: 'bolt', calendar: 'calendar' };

/** "40 s", "1 min 40 s", "3 min" */
export function secondsText(s: number) {
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}

function iconFor(c: Challenge): IconName {
  const p = c.preset && PRESETS.find(x => x.id === c.preset);
  return p ? PRESET_ICON[p.icon] : c.ramp ? 'bolt' : KIND_ICON[c.kind];
}

function Bar({ value, done }: { value: number; done?: boolean }) {
  return (
    <View style={st.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <View style={[st.fill, { width: `${Math.min(100, Math.round(value * 100))}%` }, done && { backgroundColor: colors.good }]} />
    </View>
  );
}

/** One box per day of the challenge: green when hit, outlined for today when it's still to do. */
function DayBoxes({ c, s }: { c: Challenge; s: ChallengeStatus }) {
  if (c.length > 60) return null;
  return (
    <View style={st.boxes} accessibilityElementsHidden importantForAccessibility="no">
      {Array.from({ length: c.length }, (_, i) => (
        <View key={i} style={[st.box, i < s.done && st.boxOn, i === s.done && !s.notYet && !s.todayHit && st.boxNext]} />
      ))}
    </View>
  );
}

function ChallengeCard({ c, s }: { c: Challenge; s: ChallengeStatus }) {
  const { t } = useTranslation();
  const custom = useApp(x => x.customExercises);
  const log = useApp(x => x.logChallenge);
  const save = useApp(x => x.saveChallenge);
  const loc = deviceLocale();
  const timed = c.kind === 'reps' && c.exerciseId && findExercise(c.exerciseId, custom).kind === 'time';
  const amount = (n: number) => (c.kind === 'water' ? `${fmtInt(n, loc)} ml` : c.kind === 'protein' ? `${n} g` : timed ? secondsText(n) : fmtInt(n, loc));

  // The line under the name.
  let sub: string;
  if (s.notYet) sub = t('challenges.startsOn', { date: shortDate(keyToMs(c.start), loc) });
  else if (c.perWeek)
    sub = [
      t('challenges.weekOf', { n: s.week, total: c.length }),
      t(c.kind === 'workouts' ? 'challenges.weekWorkouts' : 'challenges.weekDays', { n: Math.min(s.weekCount ?? 0, c.perWeek), need: c.perWeek }),
    ].join(' · ');
  else if (c.ramp) sub = [t('challenges.dayOf', { n: Math.min(c.length, s.done + (s.todayHit ? 0 : 1)), total: c.length }), t('challenges.todayTime', { time: secondsText(s.todayGoal) })].join(' · ');
  else if (c.kind === 'tick') sub = t('challenges.daysDone', { n: s.done, total: c.length });
  else sub = [t('challenges.todayOf', { n: amount(s.today), goal: amount(s.todayGoal) }), t('challenges.daysDone', { n: s.done, total: c.length })].join(' · ');
  const auto = c.kind !== 'tick' && c.kind !== 'reps';

  const tick = () => {
    if (s.todayHit) {
      log(c.id, 0, dayKey(), true);
      return;
    }
    log(c.id, 1, dayKey(), true);
    const left = c.length - s.done - 1;
    toast(left > 0 ? t('challenges.tickedToast', { n: s.done + 1, left }) : t('challenges.tickedLast'));
  };
  const step = timed ? 30 : (c.target ?? 0) >= 50 ? 10 : 5;
  const byHand = c.log?.[dayKey()] ?? 0;
  const stop = async () => {
    if (await confirm(t('challenges.stopAsk', { name: c.name }), t('challenges.stop'), t('common.cancel'))) save({ ...c, stoppedAt: Date.now() });
  };

  return (
    <View style={st.item}>
      <View style={st.itemHead}>
        <View style={st.ico}>
          <Icon name={iconFor(c)} size={22} color={colors.accent} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={st.name} numberOfLines={2}>
            {c.name}
          </Text>
          <Text style={st.sub}>
            {sub}
            {auto && !s.notYet ? ` · ${t('challenges.auto')}` : ''}
          </Text>
        </View>
        {!s.notYet && (c.kind === 'tick' || c.ramp) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={s.todayHit ? t('challenges.undoTick') : t('challenges.tickToday')}
            onPress={tick}
            style={[st.tick, s.todayHit && st.tickOn]}>
            <Icon name="check" size={16} color={s.todayHit ? colors.good : colors.accentInk} />
            <Text style={[st.tickText, s.todayHit && { color: colors.good }]}>{s.todayHit ? t('challenges.done') : t('challenges.todayDone')}</Text>
          </Pressable>
        )}
        {!s.notYet && c.kind === 'reps' && (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {byHand > 0 && <IconButton icon="remove" label={t('challenges.less', { n: timed ? secondsText(step) : step })} onPress={() => log(c.id, -Math.min(step, byHand))} />}
            <Pressable accessibilityRole="button" accessibilityLabel={t('challenges.addLabel', { n: timed ? secondsText(step) : step })} onPress={() => log(c.id, step)} style={st.tick}>
              <Text style={st.tickText}>{timed ? `+ ${step} s` : t('challenges.add', { n: step })}</Text>
            </Pressable>
          </View>
        )}
        <IconButton icon="close" size={18} color={colors.text2} label={t('challenges.stop')} onPress={stop} />
      </View>
      {c.perWeek ? (
        <>
          <Bar value={s.done / c.length} />
          <Text style={st.sub}>{t('challenges.weeksDone', { n: s.done, total: c.length })}</Text>
        </>
      ) : c.kind === 'reps' || c.kind === 'steps' || c.kind === 'water' || c.kind === 'protein' ? (
        <>
          <Bar value={s.todayGoal ? s.today / s.todayGoal : 0} done={s.todayHit} />
          <DayBoxes c={c} s={s} />
        </>
      ) : (
        <DayBoxes c={c} s={s} />
      )}
    </View>
  );
}

export function ChallengesPane() {
  const { t } = useTranslation();
  const now = useNow(true, 60_000);
  const challenges = useApp(s => s.challenges);
  const workouts = useApp(s => s.workouts);
  const days = useApp(s => s.days);
  const settings = useApp(s => s.settings);
  const custom = useApp(s => s.customExercises);
  const del = useApp(s => s.deleteChallenge);
  const [adding, setAdding] = useState(false);
  const loc = deviceLocale();

  const { going, finished } = useMemo(() => splitChallenges(challenges ?? [], { workouts, days, settings, customExercises: custom }, now), [challenges, workouts, days, settings, custom, now]);

  return (
    <>
      <Card>
        <CardTitle icon="fire" right={going.length ? <Text style={st.right}>{t('challenges.going', { count: going.length })}</Text> : undefined}>
          {t('challenges.yours')}
        </CardTitle>
        {going.length === 0 && <Empty>{t('challenges.none')}</Empty>}
        {going.map(({ c, s }) => (
          <ChallengeCard key={c.id} c={c} s={s} />
        ))}
        <Button icon="add" title={t('challenges.new')} onPress={() => setAdding(true)} style={{ marginTop: space.sm }} />
      </Card>

      {finished.length > 0 && (
        <Card>
          <CardTitle icon="okCircle">{t('challenges.finished')}</CardTitle>
          {finished.map(({ c, s }) => (
            <Pressable
              key={c.id}
              style={st.doneRow}
              accessibilityRole="button"
              accessibilityHint={t('challenges.delete')}
              onLongPress={async () => {
                if (await confirm(t('challenges.deleteAsk', { name: c.name }), t('challenges.delete'), t('common.cancel'))) del(c.id);
              }}>
              <View style={[st.ico, { backgroundColor: 'rgba(83,197,86,0.16)' }]}>
                <Icon name="check" size={20} color={colors.good} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={st.name}>{c.name}</Text>
                <Text style={st.sub}>{t('challenges.finishedOn', { date: shortDate(keyToMs(s.finishedOn!), loc) })}</Text>
              </View>
            </Pressable>
          ))}
        </Card>
      )}

      {adding && <NewChallenge onClose={() => setAdding(false)} />}
    </>
  );
}

type OwnKind = 'steps' | 'workouts' | 'reps' | 'tick';
type StartWhen = 'today' | 'tomorrow' | 'monday';
const REMIND_TIMES = [null, 7 * 60, 12 * 60, 19 * 60] as const;

function Option({ on, onPress, icon, title, hint }: { on: boolean; onPress: () => void; icon?: IconName; title: string; hint: string }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={[st.opt, on && st.optOn]}>
      {icon && (
        <View style={st.ico}>
          <Icon name={icon} size={22} color={colors.accent} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={st.name}>{title}</Text>
        <Text style={st.sub}>{hint}</Text>
      </View>
    </Pressable>
  );
}

function NewChallenge({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const exName = useExName();
  const settings = useApp(s => s.settings);
  const custom = useApp(s => s.customExercises);
  const save = useApp(s => s.saveChallenge);
  const [mode, setMode] = useState<'ready' | 'own'>('ready');
  const [preset, setPreset] = useState<PresetId>(PRESETS[0].id);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<OwnKind>('tick');
  const [target, setTarget] = useState<number | undefined>(undefined);
  const [days, setDays] = useState<number | undefined>(21);
  const [weeks, setWeeks] = useState<number | undefined>(4);
  const [perWeek, setPerWeek] = useState<number | undefined>(3);
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [when, setWhen] = useState<StartWhen>('today');
  const [remindAt, setRemindAt] = useState<number | null>(null);

  const ex = exerciseId ? findExercise(exerciseId, custom) : null;
  const timed = ex?.kind === 'time';
  const today = dayKey();
  const dow = (new Date().getDay() + 6) % 7; // Monday = 0
  const start = when === 'today' ? today : when === 'tomorrow' ? addDays(today, 1) : addDays(today, 7 - dow);
  const timeText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

  const pickKind = (k: OwnKind) => {
    setKind(k);
    setTarget(k === 'steps' ? settings.stepGoal : k === 'reps' ? 50 : undefined);
    if (k === 'tick' && remindAt === null) setRemindAt(19 * 60);
  };

  const begin = () => {
    let c: Omit<Challenge, 'id' | 'updatedAt'>;
    if (mode === 'ready') {
      const p = PRESETS.find(x => x.id === preset)!;
      c = fromPreset(p, settings, t(`challenges.presets.${p.id}.name`), start);
    } else {
      if (!name.trim()) return toast(t('challenges.sheet.needName'));
      if (kind === 'reps' && !exerciseId) return toast(t('challenges.sheet.needExercise'));
      c =
        kind === 'workouts'
          ? { name: name.trim(), kind, start, length: Math.max(1, weeks ?? 4), perWeek: Math.max(1, Math.min(7, perWeek ?? 3)) }
          : {
              name: name.trim(),
              kind,
              start,
              length: Math.max(1, Math.min(365, days ?? 21)),
              ...(kind === 'steps' || kind === 'reps' ? { target: Math.max(1, target ?? 1) } : {}),
              ...(kind === 'reps' && exerciseId ? { exerciseId } : {}),
            };
    }
    save({ ...c, remindAt });
    if (remindAt !== null) void askNotificationPermission();
    toast(t('challenges.sheet.started'));
    onClose();
  };

  return (
    <Sheet
      visible
      tall
      title={t('challenges.new')}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" title={t('challenges.sheet.cancel')} onPress={onClose} style={{ flex: 1 }} />
          <Button title={t('challenges.sheet.start')} onPress={begin} style={{ flex: 1 }} />
        </>
      }>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'ready', label: t('challenges.sheet.ready') },
          { value: 'own', label: t('challenges.sheet.own') },
        ]}
        style={{ marginBottom: space.md }}
      />
      {mode === 'ready' ? (
        PRESETS.map(p => (
          <Option key={p.id} on={preset === p.id} onPress={() => setPreset(p.id)} icon={PRESET_ICON[p.icon]} title={t(`challenges.presets.${p.id}.name`)} hint={t(`challenges.presets.${p.id}.hint`)} />
        ))
      ) : (
        <>
          <Field label={t('challenges.sheet.name')}>
            <Input value={name} onChangeText={setName} placeholder={t('challenges.sheet.namePh')} maxLength={60} accessibilityLabel={t('challenges.sheet.name')} />
          </Field>
          <Text style={st.label}>{t('challenges.sheet.what')}</Text>
          {(['steps', 'workouts', 'reps', 'tick'] as OwnKind[]).map(k => (
            <Option key={k} on={kind === k} onPress={() => pickKind(k)} title={t(`challenges.sheet.kind.${k}`)} hint={t(`challenges.sheet.kindHint.${k}`)} />
          ))}
          {kind === 'reps' && (
            <Field label={t('challenges.sheet.exercise')}>
              <Button variant="ghost" icon="workout" title={ex ? exName(ex) : t('challenges.sheet.pickExercise')} onPress={() => setPicking(true)} />
            </Field>
          )}
          <View style={st.two}>
            {kind === 'steps' && (
              <Field label={t('challenges.sheet.stepsTarget')}>
                <NumberInput value={target} onChange={setTarget} accessibilityLabel={t('challenges.sheet.stepsTarget')} />
              </Field>
            )}
            {kind === 'reps' && (
              <Field label={timed ? t('challenges.sheet.secondsTarget') : t('challenges.sheet.repsTarget')}>
                <NumberInput value={target} onChange={setTarget} accessibilityLabel={timed ? t('challenges.sheet.secondsTarget') : t('challenges.sheet.repsTarget')} />
              </Field>
            )}
            {kind === 'workouts' ? (
              <>
                <Field label={t('challenges.sheet.perWeek')}>
                  <NumberInput value={perWeek} onChange={setPerWeek} accessibilityLabel={t('challenges.sheet.perWeek')} />
                </Field>
                <Field label={t('challenges.sheet.weeks')}>
                  <NumberInput value={weeks} onChange={setWeeks} accessibilityLabel={t('challenges.sheet.weeks')} />
                </Field>
              </>
            ) : (
              <Field label={t('challenges.sheet.days')}>
                <NumberInput value={days} onChange={setDays} accessibilityLabel={t('challenges.sheet.days')} />
              </Field>
            )}
          </View>
        </>
      )}
      <Text style={st.label}>{t('challenges.sheet.starts')}</Text>
      <Segmented
        value={when}
        onChange={setWhen}
        options={[
          { value: 'today', label: t('challenges.sheet.startToday') },
          { value: 'tomorrow', label: t('challenges.sheet.startTomorrow') },
          { value: 'monday', label: t('challenges.sheet.startMonday') },
        ]}
      />
      <Text style={st.label}>{t('challenges.sheet.remind')}</Text>
      <View style={st.chips}>
        {REMIND_TIMES.map(m => (
          <Pressable key={String(m)} accessibilityRole="radio" accessibilityState={{ selected: remindAt === m }} onPress={() => setRemindAt(m)} style={[st.chip, remindAt === m && st.chipOn]}>
            <Text style={[st.chipText, remindAt === m && { color: colors.accentInk }]}>{m === null ? t('challenges.sheet.remindOff') : t('challenges.sheet.remindAt', { time: timeText(m) })}</Text>
          </Pressable>
        ))}
      </View>
      <ExercisePicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={id => {
          setExerciseId(id);
          const e = findExercise(id, custom);
          setTarget(e.kind === 'time' ? 60 : 50);
          if (!name.trim()) setName(exName(e));
        }}
      />
    </Sheet>
  );
}

const st = StyleSheet.create({
  right: { color: colors.text2, fontSize: font.small },
  item: { paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  ico: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(255,122,61,0.16)', alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  sub: { color: colors.text2, fontSize: font.small, marginTop: 2 },
  tick: { minHeight: 40, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', gap: 4 },
  tickOn: { backgroundColor: 'rgba(83,197,86,0.18)' },
  tickText: { color: colors.accentInk, fontWeight: '800', fontSize: font.small },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surface2, overflow: 'hidden', marginTop: space.sm, marginBottom: 4 },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.accent },
  boxes: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, marginTop: space.sm },
  box: { width: 9, height: 9, borderRadius: 2, backgroundColor: colors.surface2 },
  boxOn: { backgroundColor: colors.good },
  boxNext: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.accent },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, minHeight: 48 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface2, borderRadius: radius.lg, borderWidth: 2, borderColor: 'transparent', padding: space.sm + 2, marginBottom: space.sm },
  optOn: { borderColor: colors.accent },
  label: { color: colors.text2, fontSize: font.small, fontWeight: '700', marginTop: space.md, marginBottom: space.sm },
  two: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  chip: { minHeight: 40, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontWeight: '700', fontSize: font.small },
});
