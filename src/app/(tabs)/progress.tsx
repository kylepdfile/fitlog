// PROGRESS: stat tiles, badges, charts (body weight, weekly volume, each exercise, steps) and personal bests.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BADGES, isEarned, useBadgeStats } from '@/badges/badges';
import { BarChart, LineChart, type Bar } from '@/components/charts/Charts';
import { Button, Card, CardTitle, Divider, Empty, Grow, Row, Screen, Txt } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useExName, useSetText, useUnits } from '@/lib/names';
import { dayKey, fmtInt, keyToMs, kgTo, kmTo, longDate, shortDate, weekStart } from '@/lib/util';
import { personalBests, weekStreak } from '@/store/stats';
import { findExercise, useApp, workoutVolume } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <View style={st.tile}>
      <Text style={st.tileLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={st.tileValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={st.tileLabel} numberOfLines={1}>
        {sub}
      </Text>
    </View>
  );
}

export default function Progress() {
  const { t } = useTranslation();
  const loc = deviceLocale();
  const exName = useExName();
  const setText = useSetText();
  const { weightUnit, distanceUnit } = useUnits();
  const workouts = useApp(s => s.workouts);
  const bodyWeight = useApp(s => s.bodyWeight);
  const days = useApp(s => s.days);
  const custom = useApp(s => s.customExercises);
  const [chosen, setChosen] = useState<string | null>(null);
  const now = useNow(true, 60_000);
  const dateFmt = (ms: number) => shortDate(ms, loc);

  const kindOf = useMemo(() => (id: string) => findExercise(id, custom).kind, [custom]);
  const bests = useMemo(() => personalBests(workouts, kindOf), [workouts, kindOf]);
  const thisWeek = workouts.filter(w => (w.end ?? w.start) >= weekStart(now)).length;
  const streak = useMemo(() => weekStreak(workouts), [workouts]);
  const lastWeight = bodyWeight[bodyWeight.length - 1];
  const badgeStats = useBadgeStats(now);
  const earnedBadges = BADGES.filter(b => isEarned(b, badgeStats));

  // Exercises you've logged, most recent first.
  const usedIds = useMemo(() => {
    const seen: string[] = [];
    for (let i = workouts.length - 1; i >= 0; i--) for (const e of workouts[i].entries) if (!seen.includes(e.exerciseId)) seen.push(e.exerciseId);
    return seen;
  }, [workouts]);
  const exId = chosen && usedIds.includes(chosen) ? chosen : usedIds[0];
  const ex = exId ? findExercise(exId, custom) : null;

  const exPoints = useMemo(() => {
    if (!ex) return [];
    return workouts
      .map(w => {
        const e = w.entries.find(x => x.exerciseId === ex.id);
        if (!e) return null;
        const vals = e.sets.map(s =>
          ex.kind === 'weight' ? kgTo(s.weight ?? 0, weightUnit) : ex.kind === 'bodyweight' ? (s.reps ?? 0) : ex.kind === 'time' ? (s.seconds ?? 0) : kmTo(s.distance ?? 0, distanceUnit),
        );
        const best = Math.max(0, ...vals);
        return best ? { x: w.end ?? w.start, y: best } : null;
      })
      .filter((p): p is { x: number; y: number } => !!p);
  }, [workouts, ex, weightUnit, distanceUnit]);
  const exFmt = (v: number) =>
    !ex ? String(v) : ex.kind === 'weight' ? `${v} ${weightUnit}` : ex.kind === 'bodyweight' ? `${v} ${t('workout.col.reps').toLowerCase()}` : ex.kind === 'time' ? `${v} s` : `${v} ${distanceUnit}`;

  const volumeBars: Bar[] = useMemo(() => {
    const start = weekStart(now);
    const bars: Bar[] = [];
    for (let i = 7; i >= 0; i--) {
      const ws = new Date(start);
      ws.setDate(ws.getDate() - i * 7);
      const we = new Date(ws);
      we.setDate(we.getDate() + 7);
      const vol = workouts.filter(w => (w.end ?? w.start) >= ws.getTime() && (w.end ?? w.start) < we.getTime()).reduce((a, w) => a + workoutVolume(w), 0);
      bars.push({ label: shortDate(ws.getTime(), loc), key: t('progress.weekOf', { date: shortDate(ws.getTime(), loc) }), value: Math.round(kgTo(vol, weightUnit)) });
    }
    return bars;
  }, [workouts, weightUnit, loc, t, now]);

  const stepBars: Bar[] = useMemo(() => {
    const bars: Bar[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      bars.push({ label: String(d.getDate()), key: longDate(d.getTime(), loc), value: days[dayKey(d)]?.steps ?? 0 });
    }
    return bars;
  }, [days, loc, now]);

  const bestList = useMemo(
    () => [...bests.entries()].map(([id, b]) => ({ ex: findExercise(id, custom), b })).sort((a, b) => exName(a.ex).localeCompare(exName(b.ex))),
    [bests, custom, exName],
  );

  return (
    <Screen title={t('tabs.progress')}>
      <View style={st.tiles}>
        <Tile label={t('progress.thisWeek')} value={String(thisWeek)} sub={t('common.workout', { count: thisWeek })} />
        <Tile label={t('progress.streak')} value={`${streak}🔥`} sub={t('progress.weeks', { count: streak })} />
        <Tile label={t('today.bodyWeight')} value={lastWeight ? String(kgTo(lastWeight.kg, weightUnit)) : '–'} sub={weightUnit} />
      </View>

      <Card>
        <CardTitle icon="trophy" right={<Txt muted small>{t('badges.count', { n: earnedBadges.length, total: BADGES.length })}</Txt>}>
          {t('badges.title')}
        </CardTitle>
        <Txt style={{ fontSize: 26, marginBottom: space.md }}>
          {earnedBadges.length ? earnedBadges.map(b => b.emoji).join(' ') : '🏅'}
        </Txt>
        <Row>
          <Button small variant="ghost" title={t('badges.seeAll')} onPress={() => router.push('/badges')} />
        </Row>
      </Card>

      <Card>
        <CardTitle icon="scale">{t('progress.bodyWeight', { unit: weightUnit })}</CardTitle>
        {bodyWeight.length >= 2 ? (
          <LineChart
            points={bodyWeight.map(b => ({ x: keyToMs(b.date), y: kgTo(b.kg, weightUnit) }))}
            fmt={v => `${v} ${weightUnit}`}
            dateFmt={dateFmt}
            name={t('today.bodyWeight')}
            label={t('progress.bodyWeight', { unit: weightUnit })}
          />
        ) : (
          <Empty>{t('progress.needTwoWeights')}</Empty>
        )}
      </Card>

      <Card>
        <CardTitle icon="workout">{t('progress.volume', { unit: weightUnit })}</CardTitle>
        {workouts.length ? (
          <BarChart bars={volumeBars} fmt={v => `${fmtInt(v, loc)} ${weightUnit}`} name={weightUnit} label={t('progress.volume', { unit: weightUnit })} />
        ) : (
          <Empty>{t('progress.needWorkout')}</Empty>
        )}
      </Card>

      <Card>
        <CardTitle icon="progress">{t('progress.exercise')}</CardTitle>
        {ex ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: space.sm }} contentContainerStyle={{ gap: space.sm }}>
              {usedIds.map(id => (
                <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: id === ex.id }} onPress={() => setChosen(id)} style={[st.chip, id === ex.id && st.chipOn]}>
                  <Text style={[st.chipText, id === ex.id && { color: colors.accentInk, fontWeight: '700' }]}>{exName(findExercise(id, custom))}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Txt muted small style={{ marginBottom: space.sm }}>
              {t(`progress.exerciseHint.${ex.kind}`)}
            </Txt>
            {exPoints.length >= 2 ? (
              <LineChart points={exPoints} fmt={exFmt} dateFmt={dateFmt} name={exName(ex)} label={t('progress.exercise')} />
            ) : (
              <Empty>{t('progress.needTwoSessions')}</Empty>
            )}
          </>
        ) : (
          <Empty>{t('progress.noExerciseData')}</Empty>
        )}
      </Card>

      <Card>
        <CardTitle icon="trophy">{t('progress.bests')}</CardTitle>
        {bestList.length ? (
          bestList.map(({ ex: e, b }, i) => (
            <View key={e.id}>
              {i > 0 && <Divider />}
              <Row>
                <Grow>
                  <Txt numberOfLines={1}>{exName(e)}</Txt>
                </Grow>
                <Txt bold>{setText(e.kind, b.set, true)}</Txt>
                <Txt muted small>
                  {shortDate(b.date, loc)}
                </Txt>
              </Row>
            </View>
          ))
        ) : (
          <Empty>{t('progress.noBests')}</Empty>
        )}
      </Card>

      <Card>
        <CardTitle icon="steps">{t('progress.steps')}</CardTitle>
        {stepBars.some(b => b.value > 0) ? (
          <BarChart bars={stepBars} fmt={v => fmtInt(v, loc)} name={t('today.steps')} label={t('progress.steps')} />
        ) : (
          <Empty>{t('progress.needSteps')}</Empty>
        )}
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  tile: { flex: 1, minWidth: 0, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md },
  tileLabel: { color: colors.text2, fontSize: font.small - 1 },
  tileValue: { color: colors.text, fontSize: 26, fontWeight: '700', marginVertical: 2 },
  chip: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.text2, fontSize: font.small + 1 },
});
