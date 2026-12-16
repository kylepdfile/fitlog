// WEEKLY CHECK-IN: compares the real weigh-ins with the plan and, if needed, suggests a small
// change to the food goal (the maths is in src/plan/checkIn.ts). It always asks first.
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { Button, Card, NumberInput, Row, Screen, toast, Txt } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useEnergy, useUnits } from '@/lib/names';
import { kgTo, shortDate, toKg } from '@/lib/util';
import { nextCheckIn, weeklyCheckIn, type CheckIn } from '@/plan/checkIn';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';

const DAY = 86_400_000;
const HOW_STEPS = [
  ['checkIn.how1Title', 'checkIn.how1'],
  ['checkIn.how2Title', 'checkIn.how2'],
  ['checkIn.how3Title', 'checkIn.how3'],
  ['checkIn.how4Title', 'checkIn.how4'],
  ['checkIn.how5Title', 'checkIn.how5'],
] as const;
const TIPS = ['checkIn.tip1', 'checkIn.tip2', 'checkIn.tip3'] as const;
const FONT = Platform.OS === 'web' ? 'system-ui, sans-serif' : undefined;

/** Weigh-ins as dots, the trend line through them, and the plan as a dashed line. */
function WeighChart({ c, a11y, unitLabel }: { c: CheckIn; a11y: string; unitLabel: (kg: number) => string }) {
  const { t } = useTranslation();
  const [w, setW] = useState(0);
  const trend = c.trend!;
  const H = 190;
  const left = 34; // room for the kg numbers
  const right = Math.max(left + 60, w - 46); // room for the "You" / "Plan" labels
  const top = 14;
  const bottom = H - 26;
  const from = trend.fromMs;
  const to = from + 20 * DAY;
  const first = c.points[0].ms;
  const trendAt = (ms: number) => trend.kg + (trend.perDay * (ms - from)) / DAY;
  const planAt = (ms: number) => trendAt(first) + (c.planPerWeek / 7) * ((ms - first) / DAY);
  const ends = [trendAt(first), trendAt(to), planAt(to), ...c.points.map(p => p.kg)];
  let lo = Math.min(...ends);
  let hi = Math.max(...ends);
  if (hi - lo < 2) { const mid = (hi + lo) / 2; lo = mid - 1; hi = mid + 1; }
  lo -= 0.3;
  hi += 0.3;
  const x = (ms: number) => left + ((ms - first) / Math.max(DAY, to - first)) * (right - left);
  const y = (kg: number) => top + ((hi - kg) / (hi - lo)) * (bottom - top);
  // The two end labels never sit on top of each other.
  let youY = y(trendAt(to));
  let planY = y(planAt(to));
  if (Math.abs(youY - planY) < 16) {
    const mid = (youY + planY) / 2;
    const up = youY <= planY ? -1 : 1;
    youY = mid + up * 8;
    planY = mid - up * 8;
  }
  const grid = [hi - 0.3, (hi + lo) / 2, lo + 0.3];
  const loc = deviceLocale();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={a11y} onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: H }}>
      {w > 0 && (
        <Svg width={w} height={H}>
          {grid.map((g, i) => (
            <Line key={i} x1={left} x2={right} y1={y(g)} y2={y(g)} stroke={colors.line} strokeWidth={1} />
          ))}
          {grid.map((g, i) => (
            <SvgText key={'l' + i} fontFamily={FONT} x={left - 8} y={y(g) + 4} fill={colors.text2} fontSize={11} textAnchor="end">
              {unitLabel(g)}
            </SvgText>
          ))}
          <Line x1={x(first)} y1={y(planAt(first))} x2={x(to)} y2={y(planAt(to))} stroke={colors.text2} strokeWidth={2} strokeDasharray="6 5" />
          <Line x1={x(first)} y1={y(trendAt(first))} x2={x(to)} y2={y(trendAt(to))} stroke={colors.accent} strokeWidth={3} strokeLinecap="round" />
          {c.points.map(p => (
            <Circle key={p.ms} cx={x(p.ms)} cy={y(p.kg)} r={4.5} fill={colors.series} stroke={colors.surface} strokeWidth={2} />
          ))}
          <SvgText fontFamily={FONT} x={right + 6} y={youY + 4} fill={colors.text} fontSize={12} fontWeight="700">
            {t('checkIn.chartYou')}
          </SvgText>
          <SvgText fontFamily={FONT} x={right + 6} y={planY + 4} fill={colors.text2} fontSize={12}>
            {t('checkIn.chartPlan')}
          </SvgText>
          <SvgText fontFamily={FONT} x={x(first)} y={H - 6} fill={colors.text2} fontSize={11}>
            {shortDate(first, loc)}
          </SvgText>
          <SvgText fontFamily={FONT} x={right} y={H - 6} fill={colors.text2} fontSize={11} textAnchor="end">
            {shortDate(to, loc)}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={st.stat}>
      <Text style={st.statValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={st.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

function HowItWorks() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={st.howHead}>
        <Txt bold style={{ flex: 1 }}>
          {t('checkIn.how')}
        </Txt>
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <Icon name="chevron" size={22} color={colors.text2} />
        </View>
      </Pressable>
      {open && (
        <View style={{ marginTop: space.md, gap: space.md }}>
          <Txt muted>{t('checkIn.howIntro')}</Txt>
          {HOW_STEPS.map(([title, text], i) => (
            <View key={title} style={st.howStep}>
              <View style={st.howNum}>
                <Text style={st.howNumText}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Txt bold>{t(title)}</Txt>
                <Txt muted small>
                  {t(text)}
                </Txt>
              </View>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

export default function CheckInScreen() {
  const { t } = useTranslation();
  const profile = useApp(s => s.profile);
  const weights = useApp(s => s.bodyWeight);
  const days = useApp(s => s.days);
  const kcalNow = useApp(s => s.settings.calorieGoal);
  const stepGoal = useApp(s => s.settings.stepGoal);
  // Your own meals never change by themselves, so only an app-made plan "changes to match".
  const mealPlanKcal = useApp(s => (s.mealPlan?.own ? undefined : s.mealPlan?.kcal));
  const finishCheckIn = useApp(s => s.finishCheckIn);
  const logBodyWeight = useApp(s => s.logBodyWeight);
  const energy = useEnergy();
  const { weightUnit } = useUnits();
  const [now] = useState(() => Date.now());
  const [kg, setKg] = useState<number | undefined>();
  if (!profile) return <Redirect href="/" />;

  const c = weeklyCheckIn({ profile, weights, days, kcalNow, now });
  const loc = deviceLocale();
  const w = (v: number) => `${kgTo(v, weightUnit)} ${weightUnit}`;
  const dir = c.planPerWeek < 0 ? 'Lose' : c.planPerWeek > 0 ? 'Gain' : 'Keep';
  const week = Math.floor((now - profile.createdAt) / DAY / 7) + 1;
  const nextDate = new Date(nextCheckIn(now)).toLocaleDateString(loc, { day: 'numeric', month: 'long' });

  // No change, but not really on track either: the scale is still too bumpy to be sure.
  const unsure = c.kind === 'onTrack' && !c.tooFast && Math.abs((c.perWeek ?? 0) - c.planPerWeek) > 0.15;
  const head =
    c.kind === 'weigh' ? t('checkIn.head.weigh')
    : unsure ? t('checkIn.head.unsure')
    : c.kind === 'lowest' ? t('checkIn.head.lowest')
    : c.kind === 'onTrack' ? (dir === 'Keep' ? t('checkIn.head.onTrackKeep') : t('checkIn.head.onTrack'))
    : c.kind === 'more' && c.tooFast ? t('checkIn.head.moreTooFast')
    : t(`checkIn.head.${c.kind}${dir}`);

  const moved = c.twoWeeksKg ?? 0;
  const rate = Math.abs(c.perWeek ?? 0);
  const trendText = Math.abs(moved) < 0.1 ? t('checkIn.same') : t(moved < 0 ? 'checkIn.down' : 'checkIn.up', { kg: w(Math.abs(moved)), rate: w(rate) });
  const planText = dir === 'Keep' ? t('checkIn.planKeep') : t(`checkIn.plan${dir}`, { rate: w(Math.abs(c.planPerWeek)) });
  const story =
    c.kind === 'weigh'
      ? t('checkIn.weighText', { count: c.points.length })
      : [trendText, planText, unsure ? t('checkIn.unsureText') : c.kind === 'onTrack' && dir !== 'Keep' ? t('checkIn.keepGoing') : '', (c.kind === 'less' || c.kind === 'more') && !c.tooFast ? t('checkIn.normal') : '']
          .filter(Boolean)
          .join(' ');

  const done = (change: number, moreSteps = 0) => {
    finishCheckIn(change, moreSteps);
    if (change) toast(t('checkIn.changed', { kcal: energy.fmt(kcalNow + change) }));
    else if (moreSteps) toast(t('checkIn.stepsAdded', { n: (stepGoal + moreSteps).toLocaleString(loc) }));
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const saveWeight = () => {
    if (!kg) return toast(t('today.typeWeight'));
    logBodyWeight(toKg(kg, weightUnit));
    setKg(undefined);
    toast(t('today.weightSaved'));
    // With this weigh-in there may be enough to check the plan now; if not, see you next week.
    const s = useApp.getState();
    if (weeklyCheckIn({ profile, weights: s.bodyWeight, days: s.days, kcalNow, now }).kind === 'weigh') done(0);
  };

  const n = Math.abs(c.change);
  const slices = Math.max(1, Math.round(n / 80)); // a slice of bread is about 80 kcal

  return (
    <Screen title={t('checkIn.title')} back>
      <Card>
        <Text style={st.kicker}>{t('checkIn.kicker')}</Text>
        <Txt muted small>
          {t('checkIn.week', { n: week, date: shortDate(now, loc) })}
        </Txt>
        <Text style={st.head} accessibilityRole="header">
          {head}
        </Text>
        <Txt muted>{story}</Txt>
      </Card>

      {c.trend && (
        <Card>
          <Txt muted small style={{ marginBottom: space.sm }}>
            {t('checkIn.chartTitle')}
          </Txt>
          <WeighChart
            c={c}
            unitLabel={v => String(Math.round(kgTo(v, weightUnit)))}
            a11y={t('checkIn.chartA11y', {
              n: c.points.length,
              from: shortDate(c.points[0].ms, loc),
              to: shortDate(c.points[c.points.length - 1].ms, loc),
              you: trendText,
              plan: planText,
            })}
          />
          <View style={st.stats}>
            <Stat value={`${moved > 0 ? '+' : moved < 0 ? '−' : ''}${w(Math.abs(moved))}`} label={t('checkIn.statChange')} />
            <Stat value={w(rate)} label={t('checkIn.statRate')} />
            <Stat value={t('checkIn.statFoodValue', { n: c.foodDays })} label={t('checkIn.statFood')} />
          </View>
        </Card>
      )}

      <Card style={st.advice}>
        {c.kind === 'onTrack' && (
          <>
            <Txt bold>{unsure ? t('checkIn.noChangeYet') : t('checkIn.noChangeTitle')}</Txt>
            <Txt muted style={st.adviceText}>
              {t('checkIn.noChangeText', { kcal: energy.fmt(kcalNow) })}
            </Txt>
            <Button title={unsure ? t('checkIn.gotIt') : t('checkIn.great')} onPress={() => done(0)} />
          </>
        )}
        {(c.kind === 'less' || c.kind === 'more') && (
          <>
            <Txt bold>{t(c.kind === 'less' ? 'checkIn.lessTitle' : 'checkIn.moreTitle', { n: energy.fmt(n) })}</Txt>
            <Txt muted style={st.adviceText}>
              {[
                t('checkIn.changeText', { next: energy.fmt(c.kcalNext), now: energy.fmt(kcalNow) }),
                t('checkIn.bread', { count: slices }),
                c.kind === 'more' && dir === 'Lose' ? (c.tooFast ? t('checkIn.tooFastNote') : t('checkIn.keepMuscle')) : '',
                mealPlanKcal === kcalNow ? t('checkIn.mealPlanToo') : '',
              ]
                .filter(Boolean)
                .join(' ')}
            </Txt>
            <Button title={t('checkIn.yes')} onPress={() => done(c.change)} />
            <Button variant="ghost" title={t('checkIn.keep', { kcal: energy.fmt(kcalNow) })} onPress={() => done(0)} style={{ marginTop: space.sm }} />
          </>
        )}
        {c.kind === 'lowest' && (
          <>
            <Txt bold>{t('checkIn.lowestTitle')}</Txt>
            <Txt muted style={st.adviceText}>
              {t('checkIn.lowestText', { kcal: energy.fmt(kcalNow) })}
            </Txt>
            <View style={{ gap: space.sm, marginBottom: space.md }}>
              <Row>
                <Icon name="steps" size={20} color={colors.accent} />
                <Txt style={{ flex: 1 }}>{t('checkIn.lowestSteps')}</Txt>
              </Row>
              <Row>
                <Icon name="workout" size={20} color={colors.accent} />
                <Txt style={{ flex: 1 }}>{t('checkIn.lowestWorkout')}</Txt>
              </Row>
            </View>
            <Button title={t('checkIn.addSteps')} onPress={() => done(0, 2000)} />
            <Button variant="ghost" title={t('checkIn.keepAll')} onPress={() => done(0)} style={{ marginTop: space.sm }} />
          </>
        )}
        {c.kind === 'weigh' && (
          <>
            <Txt bold style={{ marginBottom: space.sm }}>
              {t('checkIn.todayWeight')}
            </Txt>
            <Row>
              <View style={{ flex: 1 }}>
                <NumberInput decimal value={kg} onChange={setKg} placeholder={t('today.weightPlaceholder', { unit: weightUnit })} accessibilityLabel={t('checkIn.todayWeight')} onSubmitEditing={saveWeight} />
              </View>
              <Button title={t('common.save')} onPress={saveWeight} />
            </Row>
            <Txt bold style={{ marginTop: space.lg }}>
              {t('checkIn.tipsTitle')}
            </Txt>
            {TIPS.map(tip => (
              <Txt key={tip} muted small style={{ marginTop: space.xs }}>
                • {t(tip)}
              </Txt>
            ))}
            <Button variant="ghost" title={t('checkIn.later')} onPress={() => done(0)} style={{ marginTop: space.md }} />
          </>
        )}
      </Card>

      {c.kind !== 'weigh' && (
        <Txt muted small style={{ marginBottom: space.md, paddingHorizontal: space.xs }}>
          {t('checkIn.trendNote')}
        </Txt>
      )}
      <HowItWorks />
      <Txt muted small style={{ textAlign: 'center', marginTop: space.xs }}>
        {t('checkIn.next', { date: nextDate })}
      </Txt>
    </Screen>
  );
}

const st = StyleSheet.create({
  kicker: { color: colors.accent, fontSize: font.small, fontWeight: '800', letterSpacing: 1, marginBottom: 2 },
  head: { color: colors.text, fontSize: font.h1, fontWeight: '800', marginTop: space.sm, marginBottom: space.sm },
  stats: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  stat: { flex: 1, backgroundColor: colors.surface2, borderRadius: radius.md, padding: space.md },
  statValue: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  statLabel: { color: colors.text2, fontSize: font.small, marginTop: 2 },
  advice: { borderColor: colors.accent },
  adviceText: { marginTop: space.xs, marginBottom: space.md },
  howHead: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  howStep: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  howNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  howNumText: { color: colors.accent, fontWeight: '800', fontSize: font.small },
});
