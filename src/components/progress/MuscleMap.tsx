// The muscle map on Progress: a body from the front and the back, each muscle coloured by how many
// sets you did for it (this week or the last 30 days). Tap a muscle to see its sets.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { Card, CardTitle, Empty, Segmented } from '@/components/ui';
import { useExName } from '@/lib/names';
import { levelEdges, missedMuscles, muscleLevel, setsByMuscle, type Muscle } from '@/progress/muscles';
import { findExercise, useApp } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';

/** Not trained, a little, good, lots. */
export const LEVEL_COLORS = ['#3a3f4b', '#7a4127', '#c4602f', '#ff8a4f'] as const;
const BODY = '#2a2e38';

// Left half of the body (as you look at it); the right half is the same shapes mirrored.
const FRONT: Partial<Record<Muscle, string>> = {
  traps: 'M90,58 C86,62 80,66 74,68 L92,70 Z',
  shoulders: 'M76,68 C64,67 56,74 54,88 C53,98 55,106 58,111 C62,98 67,86 78,77 Z',
  chest: 'M98,72 L80,74 C70,82 64,96 66,110 C76,118 90,119 98,116 Z',
  biceps: 'M57,114 C51,124 49,138 50,150 C56,154 63,150 65,140 C67,128 66,118 62,112 Z',
  forearms: 'M50,156 C45,170 42,188 42,206 C46,209 51,209 53,206 C57,190 61,172 64,156 C60,160 54,160 50,156 Z',
  abs: 'M87,122 h10 a2,2 0 0 1 2,2 v14 h-14 v-14 a2,2 0 0 1 2,-2 Z M85,141 h14 v16 h-14 Z M85,160 h14 v16 h-14 Z M86,179 h13 v22 c-6,0 -11,-4 -13,-10 Z',
  obliques: 'M68,116 C66,140 68,168 74,194 C77,198 81,200 83,196 L82,124 C78,121 72,119 68,116 Z',
  quads: 'M72,212 C63,246 66,286 77,314 C83,321 91,319 94,309 C99,282 100,246 98,224 C90,219 80,215 72,212 Z',
  calves: 'M74,334 C70,356 72,382 76,404 L88,404 C91,382 93,356 90,334 C85,338 79,338 74,334 Z',
};
const BACK: Partial<Record<Muscle, string>> = {
  traps: 'M100,56 L88,60 C82,64 76,67 72,70 C82,74 90,86 94,104 L100,124 Z',
  shoulders: 'M74,68 C63,68 55,75 54,88 C53,98 55,106 58,111 C62,98 67,86 78,78 Z',
  lats: 'M92,106 C86,92 80,80 72,78 C66,90 66,108 70,124 C74,146 80,164 90,178 L96,170 Z',
  triceps: 'M57,114 C51,124 49,138 50,150 C56,154 63,150 65,140 C67,128 66,118 62,112 Z',
  forearms: 'M50,156 C45,170 42,188 42,206 C46,209 51,209 53,206 C57,190 61,172 64,156 C60,160 54,160 50,156 Z',
  lowerBack: 'M98,140 L100,140 L100,206 C94,206 88,200 86,190 L92,176 Z',
  glutes: 'M99,212 L99,256 C90,262 76,258 72,246 C68,232 72,218 80,212 Z',
  hamstrings: 'M73,262 C70,282 70,300 74,318 C80,324 92,322 96,312 C98,296 98,280 98,266 C90,268 80,266 73,262 Z',
  calves: 'M75,330 C67,348 68,370 76,388 C80,396 88,394 91,384 C95,366 94,346 90,332 C85,336 80,336 75,330 Z',
};
const OUTLINE =
  'M100,10 C112,10 118,20 118,32 C118,44 112,54 108,57 L110,64 C126,66 140,66 146,74 C152,82 150,98 148,112 C152,130 154,146 156,158 C158,176 160,194 158,212 C156,224 150,224 148,212 C146,192 142,176 138,160 L134,206 C136,214 134,222 132,230 C134,262 134,292 128,320 C130,346 128,374 124,404 C130,412 126,420 116,420 C110,420 110,414 112,404 C108,376 106,350 108,322 C104,292 104,262 102,232 L98,232 C96,262 96,292 92,322 C94,350 92,376 88,404 C90,414 90,420 84,420 C74,420 70,412 76,404 C72,374 70,346 72,320 C66,292 66,262 68,230 C66,222 64,214 66,206 L62,160 C58,176 54,192 52,212 C50,224 44,224 42,212 C40,194 42,176 44,158 C46,146 48,130 52,112 C50,98 48,82 54,74 C60,66 74,66 90,64 L92,57 C88,54 82,44 82,32 C82,20 88,10 100,10 Z';

/** An easy exercise to suggest for a muscle you've missed. */
const TRY: Record<Muscle, string> = {
  chest: 'ex-push-up',
  shoulders: 'ex-pike-push-up',
  biceps: 'ex-bicep-curl',
  triceps: 'ex-bench-dip',
  forearms: 'ex-farmer-s-walk',
  abs: 'ex-plank',
  obliques: 'ex-side-plank',
  quads: 'ex-bodyweight-squat',
  hamstrings: 'ex-romanian-deadlift',
  glutes: 'ex-glute-bridge',
  calves: 'ex-calf-raise',
  traps: 'ex-shrug',
  lats: 'ex-pull-up',
  lowerBack: 'ex-back-extension',
};

function Body({ parts, sets, days, picked, onPick, label }: { parts: Partial<Record<Muscle, string>>; sets: Record<Muscle, number>; days: number; picked: Muscle | null; onPick: (m: Muscle) => void; label: string }) {
  const shapes = (Object.entries(parts) as [Muscle, string][]).map(([m, d]) => ({ m, d, fill: LEVEL_COLORS[muscleLevel(sets[m], days)] }));
  return (
    <Svg viewBox="0 0 200 430" style={{ width: '100%', aspectRatio: 200 / 430 }} accessibilityLabel={label}>
      <Path d={OUTLINE} fill={BODY} />
      {[false, true].map(mirror => (
        <G key={String(mirror)} transform={mirror ? 'translate(200,0) scale(-1,1)' : undefined}>
          {shapes.map(({ m, d, fill }) => (
            <Path key={m} d={d} fill={fill} stroke={picked === m ? '#ffffff' : '#14161b'} strokeWidth={picked === m ? 2.2 : 1.6} onPress={() => onPick(m)} />
          ))}
        </G>
      ))}
    </Svg>
  );
}

export function MuscleMap() {
  const { t } = useTranslation();
  const exName = useExName();
  const now = useNow(true, 60_000);
  const workouts = useApp(s => s.workouts);
  const custom = useApp(s => s.customExercises);
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [picked, setPicked] = useState<Muscle | null>(null);
  const days = range === 'week' ? 7 : 30;

  const sets = useMemo(() => {
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - (days - 1));
    return setsByMuscle(workouts, id => findExercise(id, custom), from.getTime(), now + 1);
  }, [workouts, custom, now, days]);
  const missed = missedMuscles(sets);
  const any = Object.values(sets).some(n => n > 0);
  const [a, b] = levelEdges(days);
  const name = (m: Muscle) => t(`muscles.name.${m}`);
  const when = t(range === 'week' ? 'muscles.whenWeek' : 'muscles.whenMonth');

  return (
    <Card>
      <CardTitle icon="body">{t('muscles.title')}</CardTitle>
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { value: 'week', label: t('muscles.week') },
          { value: 'month', label: t('muscles.month') },
        ]}
        style={{ marginBottom: space.sm }}
      />
      <View style={st.maps}>
        <View style={st.fig}>
          <Body parts={FRONT} sets={sets} days={days} picked={picked} onPick={setPicked} label={t('muscles.front')} />
          <Text style={st.cap}>{t('muscles.front')}</Text>
        </View>
        <View style={st.fig}>
          <Body parts={BACK} sets={sets} days={days} picked={picked} onPick={setPicked} label={t('muscles.back')} />
          <Text style={st.cap}>{t('muscles.back')}</Text>
        </View>
      </View>
      <View style={st.legend}>
        {[t('muscles.none'), t('muscles.little', { n: a - 1 }), t('muscles.good', { a, b: b - 1 }), t('muscles.lots', { n: b })].map((l, i) => (
          <View key={l} style={st.legendItem}>
            <View style={[st.swatch, { backgroundColor: LEVEL_COLORS[i] }]} />
            <Text style={st.legendText}>{l}</Text>
          </View>
        ))}
      </View>
      {!any ? (
        <Empty>{t('muscles.nothing')}</Empty>
      ) : (
        <>
          <View style={st.tip}>
            {picked ? (
              <Text style={st.tipText}>
                <Text style={{ fontWeight: '800' }}>{name(picked)}</Text>
                {'\n'}
                {sets[picked] ? t('muscles.sets', { sets: sets[picked], when }) : t('muscles.noSets', { when })}
              </Text>
            ) : (
              <Text style={[st.tipText, { color: colors.text2 }]}>{t('muscles.tapHint')}</Text>
            )}
          </View>
          {missed.length > 0 && (
            <View style={st.missed}>
              <Icon name="warning" size={18} color={colors.warn} />
              <Text style={st.tipText}>
                <Text style={{ fontWeight: '800' }}>{t('muscles.missed', { list: missed.slice(0, 3).map(m => name(m).toLowerCase()).join(', ') })}</Text>{' '}
                {t('muscles.missedTry', { exercise: exName(findExercise(TRY[missed[0]], custom)).toLowerCase() })}
              </Text>
            </View>
          )}
        </>
      )}
    </Card>
  );
}

const st = StyleSheet.create({
  maps: { flexDirection: 'row', gap: space.sm },
  fig: { flex: 1, alignItems: 'center' },
  cap: { color: colors.text2, fontSize: font.small, marginTop: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendText: { color: colors.text2, fontSize: font.small - 1 },
  tip: { backgroundColor: colors.surface2, borderRadius: radius.md, padding: space.sm + 2, marginTop: space.sm, minHeight: 44, justifyContent: 'center' },
  tipText: { color: colors.text, fontSize: font.small + 1, flex: 1 },
  missed: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', backgroundColor: 'rgba(242,179,61,0.13)', borderRadius: radius.md, padding: space.sm + 2, marginTop: space.sm },
});
