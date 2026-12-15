// "Your week" on Progress: workouts, kg lifted, steps and food-goal days, each compared with the week
// before, plus the best moment of the week. The arrows go back through earlier weeks.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Card, CardTitle, IconButton } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useExName, useSetText, useUnits } from '@/lib/names';
import { fmtInt, keyToMs, kgTo, longDate, shortDate } from '@/lib/util';
import { change, weekNumbers, weekStartBack } from '@/progress/recap';
import { findExercise, useApp } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';

/** How far back the arrows go. */
const MAX_BACK = 12;

function Tile({ value, label, delta, soFar }: { value: string; label: string; delta: { text: string; up: boolean | null } | null; soFar: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={st.tile}>
      <Text style={st.tileValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
      <Text style={st.tileLabel}>{label}</Text>
      {delta && (
        <Text style={[st.delta, delta.up === true && { color: colors.good }]}>
          {delta.text === 'same' ? t(soFar ? 'recap.sameSoFar' : 'recap.same') : t(soFar ? 'recap.changedSoFar' : 'recap.changed', { change: delta.text })}
        </Text>
      )}
    </View>
  );
}

export function WeekRecap() {
  const { t } = useTranslation();
  const loc = deviceLocale();
  const exName = useExName();
  const setText = useSetText();
  const { weightUnit } = useUnits();
  const now = useNow(true, 60_000);
  const workouts = useApp(s => s.workouts);
  const days = useApp(s => s.days);
  const settings = useApp(s => s.settings);
  const custom = useApp(s => s.customExercises);
  const challenges = useApp(s => s.challenges);
  const [back, setBack] = useState(0);

  const { week, before, first } = useMemo(() => {
    const data = { workouts, days, settings, customExercises: custom, challenges };
    const kindOf = (id: string) => findExercise(id, custom).kind;
    const week = weekNumbers(data, weekStartBack(now, back), kindOf, now);
    // This week isn't over: compare it with the same days of last week.
    const before = weekNumbers(data, weekStartBack(now, back + 1), kindOf, now, back === 0 ? week.daysSoFar : 7);
    // Nothing at all before this week: it's your first week, so don't compare.
    const firstWorkout = workouts[0] ? workouts[0].start : Infinity;
    const firstDay = Object.keys(days).sort()[0];
    const startedAt = Math.min(firstWorkout, firstDay ? keyToMs(firstDay) : Infinity);
    return { week, before, first: startedAt >= week.start };
  }, [workouts, days, settings, custom, challenges, now, back]);

  const end = new Date(week.start);
  end.setDate(end.getDate() + 6);
  const title = back === 0 ? t('recap.thisWeek') : `${shortDate(week.start, loc)} – ${shortDate(end.getTime(), loc)}`;

  // The best moment of the week.
  let hi: { icon: IconName; title: string; text: string } | null = null;
  if (week.records.length)
    hi = {
      icon: 'trophy',
      title: t('recap.newRecords', { count: week.records.length }),
      text: week.records
        .slice(0, 3)
        .map(r => {
          const ex = findExercise(r.exerciseId, custom);
          return `${exName(ex)} ${setText(ex.kind, r.set, true)}`;
        })
        .join(' · '),
    };
  else if (week.challengesDone.length) hi = { icon: 'okCircle', title: t('recap.challengeDone'), text: week.challengesDone.join(' · ') };
  else if (week.bestStepDay) hi = { icon: 'steps', title: t('recap.bestSteps', { steps: fmtInt(week.bestStepDay.steps, loc), day: longDate(keyToMs(week.bestStepDay.key), loc) }), text: '' };
  else if (!week.workouts) hi = { icon: 'info', title: first ? t('recap.firstWeek') : t('recap.quiet'), text: '' };

  const cmp = !first;
  const foodChange = change(week.foodDays, before.foodDays);
  const foodDelta = foodChange.up === null ? foodChange : { ...foodChange, text: `${foodChange.text} ${t('recap.daysWord', { count: Math.abs(week.foodDays - before.foodDays) })}` };
  return (
    <Card style={st.card}>
      <CardTitle icon="calendar">{t('recap.title')}</CardTitle>
      <View style={st.nav}>
        <IconButton icon="left" label={t('recap.weekBefore')} onPress={() => setBack(b => Math.min(MAX_BACK, b + 1))} />
        <Text style={st.navText}>{title}</Text>
        {back > 0 ? <IconButton icon="chevron" label={t('recap.nextWeek')} onPress={() => setBack(b => Math.max(0, b - 1))} /> : <View style={{ width: 44 }} />}
      </View>
      <View style={st.tiles}>
        <Tile value={String(week.workouts)} label={t('recap.workouts', { count: week.workouts })} delta={cmp ? change(week.workouts, before.workouts) : null} soFar={back === 0} />
        <Tile value={`${fmtInt(kgTo(week.kg, weightUnit), loc)} ${weightUnit}`} label={t('recap.lifted')} delta={cmp ? change(week.kg, before.kg, true) : null} soFar={back === 0} />
        <Tile value={fmtInt(week.steps, loc)} label={t('recap.steps')} delta={cmp && before.steps ? change(week.steps, before.steps, false, n => fmtInt(n, loc)) : null} soFar={back === 0} />
        <Tile
          value={t('recap.foodDaysOf', { n: week.foodDays, total: week.daysSoFar })}
          label={t('recap.foodDays')}
          delta={cmp ? foodDelta : null}
          soFar={back === 0}
        />
      </View>
      {hi && (
        <View style={st.hi}>
          <View style={st.ico}>
            <Icon name={hi.icon} size={22} color={colors.accent} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.hiTitle}>{hi.title}</Text>
            {!!hi.text && <Text style={st.hiText}>{hi.text}</Text>}
          </View>
        </View>
      )}
    </Card>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: 'rgba(60,32,20,0.78)' },
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginBottom: space.sm },
  navText: { flex: 1, textAlign: 'center', color: colors.text, fontWeight: '700', fontSize: font.body },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexBasis: '47%', flexGrow: 1, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: radius.lg, padding: space.md },
  tileValue: { color: colors.text, fontSize: 22, fontWeight: '800' },
  tileLabel: { color: colors.text2, fontSize: font.small - 1 },
  delta: { color: colors.text2, fontSize: font.small - 1, fontWeight: '700', marginTop: 2 },
  hi: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: radius.lg, padding: space.md, marginTop: space.sm },
  ico: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(255,122,61,0.16)', alignItems: 'center', justifyContent: 'center' },
  hiTitle: { color: colors.text, fontWeight: '800', fontSize: font.body },
  hiText: { color: colors.text2, fontSize: font.small, marginTop: 2 },
});
