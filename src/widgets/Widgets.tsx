'use no memo'; // the widget library calls these as plain functions, so the React Compiler must leave this file alone
// The four home screen widgets (Android). They are drawn with the widget library's own building blocks,
// not normal app screens: rows/columns (FlexWidget), text and SVG pictures. Dark see-through cards,
// few words, one button at most. They only show numbers; they never pop up or buzz.
import { FlexWidget, SvgWidget, TextWidget, type WidgetInfo } from 'react-native-android-widget';

import i18n, { deviceLocale } from '@/i18n';
import { fmtInt, kcalTo } from '@/lib/util';
import type { EnergyUnit } from '@/store/types';
import type { WidgetNumbers } from './data';

export const WIDGET_NAMES = ['Today', 'Workout', 'Water', 'NextMeal'] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];

const C = {
  card: 'rgba(14, 26, 43, 0.88)',
  line: 'rgba(255, 255, 255, 0.1)',
  ink: '#f3f6fa',
  ink2: '#a3b3c9',
  accent: '#f3f6fa',
  accentInk: '#0e1a2b',
  brand: '#ff6a2b',
  meter: '#4d94ff',
  good: '#53c556',
  goodBg: 'rgba(83, 197, 86, 0.16)',
  chip: 'rgba(255, 255, 255, 0.08)',
  track: 'rgba(255, 255, 255, 0.12)',
} as const;

const ICON = {
  steps: '<ellipse cx="8.5" cy="9" rx="2.6" ry="4.5"/><ellipse cx="15.5" cy="15" rx="2.6" ry="4.5"/>',
  food: '<path d="M7 3v18M5 3v5a2 2 0 0 0 4 0V3M17 21V3c-2 1.5-3 4-3 7h3"/>',
  water: '<path d="M12 3.5c3 3.8 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.3 3-6.7 6-10.5z"/>',
  flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1.2-3.6 2.4-4.6.2 1.6 1 2.6 2.1 3.1C11 9 11 6 12 3z"/>',
  dumbbell: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  meal: '<path d="M7 3v18M5 3v5a2 2 0 0 0 4 0V3M17 21V3c-2 1.5-3 4-3 7h3"/>',
} as const;

/** A line icon as an SVG string. */
function icon(name: keyof typeof ICON, color: string, width = 2) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;
}

/** A progress ring with an icon in the middle. Green once the goal is reached. */
function ring(frac: number, name: keyof typeof ICON) {
  const f = Math.max(0, Math.min(1, Number.isFinite(frac) ? frac : 0));
  const col = f >= 1 ? C.good : C.meter;
  const len = 2 * Math.PI * 27;
  const arc = f > 0 ? `<circle cx="32" cy="32" r="27" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(f * len).toFixed(1)} 200" transform="rotate(-90 32 32)"/>` : '';
  const ic = `<g transform="translate(22 22) scale(0.8333)" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="none" stroke="${C.track}" stroke-width="6"/>${arc}${ic}</svg>`;
}

const t = (k: string, o?: Record<string, unknown>) => i18n.t(k as never, o as never) as unknown as string;
const loc = () => deviceLocale();
const litres = (ml: number) => `${(ml / 1000).toLocaleString(loc(), { maximumFractionDigits: 2 })} L`;

function Card({ children, click, uri, label, pad = 14, row = false }: { children: React.ReactNode; click?: string; uri?: string; label?: string; pad?: number; row?: boolean }) {
  return (
    <FlexWidget
      clickAction={uri ? 'OPEN_URI' : (click ?? 'OPEN_APP')}
      clickActionData={uri ? { uri } : undefined}
      accessibilityLabel={label}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: C.card,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: C.line,
        padding: pad,
        flexDirection: row ? 'row' : 'column',
        alignItems: row ? 'center' : undefined,
      }}
    >
      {children}
    </FlexWidget>
  );
}

const Spacer = () => <FlexWidget style={{ flex: 1 }} />;

function Small({ text, color = C.ink2 }: { text: string; color?: string }) {
  return <TextWidget text={text} maxLines={1} truncate="END" style={{ fontSize: 12, color: color as `#${string}` }} />;
}

function Button({ text, uri, done }: { text: string; uri: string; done?: boolean }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      accessibilityLabel={text}
      style={{ height: 44, width: 'match_parent', borderRadius: 14, backgroundColor: done ? C.goodBg : C.accent, justifyContent: 'center', alignItems: 'center' }}
    >
      <TextWidget text={text} style={{ fontSize: 15, fontWeight: '700', color: done ? C.good : C.accentInk }} />
    </FlexWidget>
  );
}

function Badge({ name, color, bg }: { name: keyof typeof ICON; color: string; bg: string }) {
  return (
    <FlexWidget style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: bg as `rgba(${number}, ${number}, ${number}, ${number})`, justifyContent: 'center', alignItems: 'center' }}>
      <SvgWidget svg={icon(name, color, 2.4)} style={{ width: 24, height: 24 }} />
    </FlexWidget>
  );
}

// ---------- Today: three rings ----------
export function TodayWidget({ n, info, unit }: { n: WidgetNumbers; info: WidgetInfo; unit: EnergyUnit }) {
  const size = Math.max(40, Math.min(72, Math.round((info.height || 170) - 100)));
  const w = n.workout;
  const chip =
    w.kind === 'done' ? { text: t('widget.doneChip', { name: w.name }), color: C.good, bg: C.goodBg }
    : w.kind === 'todo' || w.kind === 'ready' ? { text: w.name, color: C.ink2, bg: C.chip }
    : w.kind === 'active' ? { text: t('widget.onNow'), color: C.accent, bg: C.chip }
    : w.kind === 'rest' ? { text: t('widget.rest'), color: C.ink2, bg: C.chip }
    : null;
  const rings = [
    { f: n.steps / n.stepGoal, i: 'steps' as const, v: fmtInt(n.steps, loc()), l: t('widget.stepsOf', { goal: fmtInt(n.stepGoal, loc()) }) },
    { f: n.kcal / n.kcalGoal, i: 'food' as const, v: fmtInt(kcalTo(n.kcal, unit), loc()), l: t('widget.foodOf', { goal: fmtInt(kcalTo(n.kcalGoal, unit), loc()), unit }) },
    { f: n.waterMl / n.waterGoalMl, i: 'water' as const, v: litres(n.waterMl), l: t('widget.waterOf', { goal: litres(n.waterGoalMl) }) },
  ];
  return (
    <Card label={t('widget.today')}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', height: 24 }}>
        <TextWidget text={t('widget.today')} style={{ fontSize: 15, fontWeight: '700', color: C.ink }} />
        {chip && (
          <FlexWidget style={{ marginLeft: 8, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, backgroundColor: chip.bg as `rgba(${number}, ${number}, ${number}, ${number})` }}>
            <TextWidget text={chip.text} maxLines={1} truncate="END" style={{ fontSize: 12, fontWeight: '700', color: chip.color as `#${string}` }} />
          </FlexWidget>
        )}
        <Spacer />
      </FlexWidget>
      <Spacer />
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent' }}>
        {rings.map(r => (
          <FlexWidget key={r.i} style={{ flex: 1, flexDirection: 'column', alignItems: 'center' }}>
            <SvgWidget svg={ring(r.f, r.i)} style={{ width: size, height: size }} />
            <TextWidget text={r.v} maxLines={1} style={{ fontSize: 14, fontWeight: '700', color: C.ink, marginTop: 6 }} />
            <TextWidget text={r.l} maxLines={1} truncate="END" style={{ fontSize: 12, color: C.ink2 }} />
          </FlexWidget>
        ))}
      </FlexWidget>
      <Spacer />
    </Card>
  );
}

// ---------- Today's workout ----------
function weekdayName(wd: number) {
  // 2024-01-01 was a Monday.
  return new Date(2024, 0, 1 + wd).toLocaleDateString(loc(), { weekday: 'long' });
}

export function WorkoutWidget({ n }: { n: WidgetNumbers }) {
  const w = n.workout;
  const big = (text: string) => <TextWidget text={text} maxLines={1} truncate="END" style={{ fontSize: 20, fontWeight: '700', color: C.ink }} />;
  const header = (text: string) => (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
      <SvgWidget svg={icon('dumbbell', C.brand)} style={{ width: 16, height: 16, marginRight: 6 }} />
      <Small text={text} />
    </FlexWidget>
  );
  if (w.kind === 'done') {
    return (
      <Card uri="fitlog://progress" label={t('widget.done')}>
        <Badge name="check" color={C.good} bg={C.goodBg} />
        <Spacer />
        {big(t('widget.done'))}
        <Small text={t('widget.doneLine', { name: w.name, min: w.minutes })} />
      </Card>
    );
  }
  if (w.kind === 'rest') {
    return (
      <Card uri="fitlog://plans" label={t('widget.rest')}>
        <Badge name="moon" color={C.ink2} bg={C.chip} />
        <Spacer />
        {big(t('widget.rest'))}
        {w.next && <Small text={t('widget.restNext', { name: w.next.name, day: weekdayName(w.next.weekday) })} />}
      </Card>
    );
  }
  if (w.kind === 'active') {
    return (
      <Card uri="fitlog://workout" label={t('widget.onNow')}>
        {header(t('widget.onNow'))}
        <FlexWidget style={{ height: 8 }} />
        {big(w.name)}
        <Spacer />
        <Button text={t('widget.continue')} uri="fitlog://workout" />
      </Card>
    );
  }
  if (w.kind === 'todo' || w.kind === 'ready') {
    const uri = w.kind === 'ready' ? 'fitlog://workout' : `fitlog://start-workout?plan=${encodeURIComponent(w.planId)}&day=${encodeURIComponent(w.dayId)}`;
    return (
      <Card uri="fitlog://workout" label={t('widget.workoutTitle')}>
        {header(t('widget.workoutTitle'))}
        <FlexWidget style={{ height: 8 }} />
        {big(w.name)}
        <Small text={t('common.exercise', { count: w.exercises })} />
        <Spacer />
        <Button text={t('widget.start')} uri={uri} />
      </Card>
    );
  }
  return (
    <Card uri="fitlog://workout" label={t('widget.workoutTitle')}>
      {header(t('widget.workoutTitle'))}
      <FlexWidget style={{ height: 8 }} />
      {big(t('widget.free'))}
      <Small text={t('widget.freeLine')} />
      <Spacer />
      <Button text={t('widget.start')} uri="fitlog://workout" />
    </Card>
  );
}

// ---------- Water, with a + button ----------
export function WaterWidget({ n }: { n: WidgetNumbers }) {
  const reached = n.waterMl >= n.waterGoalMl;
  return (
    <Card row pad={12} label={t('widget.water')}>
      <FlexWidget style={{ flex: 1, flexDirection: 'column', paddingLeft: 2 }}>
        <Small text={reached ? t('widget.waterReached') : t('widget.water')} />
        <TextWidget text={litres(n.waterMl)} maxLines={1} style={{ fontSize: 17, fontWeight: '700', color: C.ink }} />
      </FlexWidget>
      <FlexWidget
        clickAction="ADD_WATER"
        accessibilityLabel={t('widget.addWater', { ml: n.glassMl })}
        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: reached ? C.good : C.accent, justifyContent: 'center', alignItems: 'center' }}
      >
        <SvgWidget svg={icon('plus', C.accentInk, 2.4)} style={{ width: 22, height: 22 }} />
      </FlexWidget>
    </Card>
  );
}

// ---------- Next meal from the meal plan ----------
export function MealWidget({ n, info, unit }: { n: WidgetNumbers; info: WidgetInfo; unit: EnergyUnit }) {
  const m = n.nextMeal;
  let top: string, name: string, line: string | null;
  let pad = 12;
  let nameLines = 1;
  if (m === null) {
    [top, name, line] = [t('widget.meals'), t('widget.noPlan'), t('widget.makePlan')];
  } else if (m === 'done') {
    [top, name, line] = [t('widget.meals'), t('widget.allEaten'), null];
  } else {
    const ideas = i18n.t('planMaker.idea', { returnObjects: true }) as Record<string, string>;
    // The calories sit on the top line, so a long meal name can have two lines when the widget is tall
    // enough for them. The top line leaves out "Next" when it wouldn't fit (about 6dp a letter).
    const scale = info.screenInfo?.fontScale || 1;
    const spare = (info.height || 80) - 54 * scale;
    pad = Math.max(8, Math.min(12, Math.floor(spare / 2)));
    nameLines = spare >= 16 ? 2 : 1;
    const o = { slot: t(`today.meals.${m.slot}`), kcal: `${fmtInt(kcalTo(m.kcal, unit), loc())} ${unit}` };
    top = t('widget.nextMeal', o);
    if (top.length * 6 * scale > (info.width || 174) - 2 * pad) top = t('widget.nextMealShort', o);
    name = ideas[m.idea] ?? m.idea;
    line = null;
  }
  return (
    <Card uri={m === null ? 'fitlog://plans' : 'fitlog://'} label={name} pad={pad}>
      <Spacer />
      <Small text={top} />
      <TextWidget text={name} maxLines={nameLines} truncate="END" style={{ fontSize: 15, fontWeight: '700', color: C.ink }} />
      {line && <Small text={line} />}
      <Spacer />
    </Card>
  );
}

/** The widget for a name, with today's numbers. */
export function widgetFor(name: string, n: WidgetNumbers, info: WidgetInfo, unit: EnergyUnit) {
  switch (name as WidgetName) {
    case 'Today':
      return <TodayWidget n={n} info={info} unit={unit} />;
    case 'Workout':
      return <WorkoutWidget n={n} />;
    case 'Water':
      return <WaterWidget n={n} />;
    default:
      return <MealWidget n={n} info={info} unit={unit} />;
  }
}
