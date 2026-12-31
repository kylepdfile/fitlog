// The muscle map on Progress: a real body from the front and the back, each muscle coloured by how many
// sets you did for it (the last 7 or 30 days). Tap a muscle to see its sets.
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { Card, CardTitle, Empty, Segmented } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useExName } from '@/lib/names';
import { BODY_H, BODY_W, SHAPES, type Shape, type Side } from '@/progress/bodyShapes';
import { muscleAt } from '@/progress/bodyTap';
import { levelEdges, missedMuscles, muscleLevel, setsByMuscle, type Muscle } from '@/progress/muscles';
import { findExercise, useApp } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';

// The body with nothing trained, and every muscle in full orange. A trained muscle's picture is laid over
// the body, stronger the more sets you did. Rendered from the same free (CC0) 3D man as the exercise guides.
const PICTURES: Record<Side, { rest: number } & Partial<Record<Muscle, number>>> = {
  front: {
    rest: require('../../../assets/muscles/front_rest.webp'),
    traps: require('../../../assets/muscles/front_traps.webp'),
    shoulders: require('../../../assets/muscles/front_shoulders.webp'),
    chest: require('../../../assets/muscles/front_chest.webp'),
    lats: require('../../../assets/muscles/front_lats.webp'),
    obliques: require('../../../assets/muscles/front_obliques.webp'),
    abs: require('../../../assets/muscles/front_abs.webp'),
    biceps: require('../../../assets/muscles/front_biceps.webp'),
    triceps: require('../../../assets/muscles/front_triceps.webp'),
    forearms: require('../../../assets/muscles/front_forearms.webp'),
    quads: require('../../../assets/muscles/front_quads.webp'),
    calves: require('../../../assets/muscles/front_calves.webp'),
  },
  back: {
    rest: require('../../../assets/muscles/back_rest.webp'),
    traps: require('../../../assets/muscles/back_traps.webp'),
    shoulders: require('../../../assets/muscles/back_shoulders.webp'),
    lats: require('../../../assets/muscles/back_lats.webp'),
    lowerBack: require('../../../assets/muscles/back_lowerBack.webp'),
    obliques: require('../../../assets/muscles/back_obliques.webp'),
    triceps: require('../../../assets/muscles/back_triceps.webp'),
    forearms: require('../../../assets/muscles/back_forearms.webp'),
    glutes: require('../../../assets/muscles/back_glutes.webp'),
    quads: require('../../../assets/muscles/back_quads.webp'),
    hamstrings: require('../../../assets/muscles/back_hamstrings.webp'),
    calves: require('../../../assets/muscles/back_calves.webp'),
  },
};

// Not trained, a little, good, lots: how strongly the orange is laid over the body, and the colour that gives (for the legend).
const STRENGTH = [0, 0.4, 0.7, 1] as const;
const LEVEL_COLORS = ['#5e697b', '#9a6b5f', '#c66c4a', '#f46e35'] as const;

/** A tap this far next to a muscle still counts for it. */
const REACH = 12;

/** An easy exercise to suggest for a muscle you haven't trained. */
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

const pct = (part: number, whole: number): `${number}%` => `${(part / whole) * 100}%`;
/** Where a muscle's picture goes on the body. */
const place = ([x, y, w, h]: Shape['box']) => ({ position: 'absolute', left: pct(x, BODY_W), top: pct(y, BODY_H), width: pct(w, BODY_W), height: pct(h, BODY_H) }) as const;

function Body({ side, sets, days, picked, onPick, label }: { side: Side; sets: Record<Muscle, number>; days: number; picked: Muscle | null; onPick: (m: Muscle) => void; label: string }) {
  const [width, setWidth] = useState(0);
  const line = picked && SHAPES[side][picked]?.line;
  const tap = (e: GestureResponderEvent) => {
    // In a browser a press is an ordinary click, which has other names for the same spot.
    const at = e.nativeEvent as Partial<Record<'locationX' | 'locationY' | 'offsetX' | 'offsetY', number>>;
    const x = at.locationX ?? at.offsetX;
    const y = at.locationY ?? at.offsetY;
    if (!width || x === undefined || y === undefined) return;
    const k = BODY_W / width;
    const muscle = muscleAt(side, x * k, y * k, REACH * k);
    if (muscle) onPick(muscle);
  };
  return (
    <View style={st.body} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <Image source={PICTURES[side].rest} style={StyleSheet.absoluteFill} contentFit="fill" />
      {(Object.entries(SHAPES[side]) as [Muscle, Shape][]).map(([m, shape]) => {
        const level = muscleLevel(sets[m], days);
        return level > 0 && <Image key={m} source={PICTURES[side][m]} style={[place(shape.box), { opacity: STRENGTH[level] }]} contentFit="fill" transition={200} />;
      })}
      {line && (
        <Svg viewBox={`0 0 ${BODY_W} ${BODY_H}`} style={StyleSheet.absoluteFill}>
          <Path d={line} fill="none" stroke="#ffffff" strokeWidth={9} strokeLinejoin="round" />
        </Svg>
      )}
      {/* On top of the pictures, so every tap lands here and is measured from the same corner. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={tap} accessibilityRole="image" accessibilityLabel={label} />
    </View>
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
  const number = (n: number) => n.toLocaleString(deviceLocale(), { maximumFractionDigits: 1 });
  /** The exercise to suggest, as it's written in the middle of a sentence ("Romanian" keeps its capital). */
  const toTry = (m: Muscle) => {
    const ex = exName(findExercise(TRY[m], custom));
    return ex.startsWith('Romanian') ? ex : ex.toLowerCase();
  };
  // Tapping the picked muscle again lets it go.
  const pick = (m: Muscle) => setPicked(was => (was === m ? null : m));
  /** For people who listen to the screen: the side of the body, and each trained muscle with its sets. */
  const spoken = (side: Side) =>
    [t(`muscles.${side}`), ...(Object.keys(SHAPES[side]) as Muscle[]).filter(m => sets[m] > 0).map(m => `${name(m)}: ${t('muscles.sets', { count: sets[m], sets: number(sets[m]), when: '' }).trim()}`)].join('. ');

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
        {(['front', 'back'] as const).map(side => (
          <View key={side} style={st.fig}>
            <Body side={side} sets={sets} days={days} picked={picked} onPick={pick} label={spoken(side)} />
            <Text style={st.cap}>{t(`muscles.${side}`)}</Text>
          </View>
        ))}
      </View>
      <View style={st.legend}>
        {[t('muscles.none'), t('muscles.little', { n: a - 1 }), t('muscles.good', { a, b: b - 1 }), t('muscles.lots', { n: b })].map((l, i) => (
          <View key={l} style={st.legendItem}>
            <View style={[st.swatch, { backgroundColor: LEVEL_COLORS[i] }]} />
            <Text style={st.legendText}>{l}</Text>
          </View>
        ))}
      </View>
      {picked ? (
        <View style={st.tip} accessibilityLiveRegion="polite">
          <Text style={st.tipText}>
            <Text style={{ fontWeight: '800' }}>{name(picked)}</Text>
            {'\n'}
            {sets[picked] ? t('muscles.sets', { count: sets[picked], sets: number(sets[picked]), when }) : t('muscles.noSets', { when, exercise: toTry(picked) })}
          </Text>
        </View>
      ) : any ? (
        <View style={st.tip}>
          <Text style={[st.tipText, { color: colors.text2 }]}>{t('muscles.tapHint')}</Text>
        </View>
      ) : null}
      {missed.length > 0 && (
        <View style={st.missed}>
          <Icon name="warning" size={18} color={colors.warn} />
          <Text style={[st.tipText, { flex: 1 }]}>
            <Text style={{ fontWeight: '800' }}>{t('muscles.missed', { list: missed.slice(0, 3).map(m => name(m).toLowerCase()).join(', ') })}</Text> {t('muscles.missedTry', { exercise: toTry(missed[0]) })}
          </Text>
        </View>
      )}
      {!any && <Empty>{t('muscles.nothing')}</Empty>}
    </Card>
  );
}

const st = StyleSheet.create({
  maps: { flexDirection: 'row', gap: space.sm, justifyContent: 'center' },
  fig: { flex: 1, alignItems: 'center', maxWidth: 260 },
  body: { width: '100%', aspectRatio: BODY_W / BODY_H },
  cap: { color: colors.text2, fontSize: font.small, marginTop: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: 6, marginTop: space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendText: { color: colors.text2, fontSize: font.small - 1 },
  tip: { backgroundColor: colors.surface2, borderRadius: radius.md, padding: space.sm + 2, marginTop: space.sm, minHeight: 44, justifyContent: 'center' },
  tipText: { color: colors.text, fontSize: font.small + 1 },
  missed: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', backgroundColor: 'rgba(242,179,61,0.13)', borderRadius: radius.md, padding: space.sm + 2, marginTop: space.sm },
});
