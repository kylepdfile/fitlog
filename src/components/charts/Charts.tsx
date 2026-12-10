// Hand-made charts: a line chart (touch or hover shows a crosshair and the value) and a column chart
// (touch or hover a column). Both can be shown as a table, so no number is hidden behind touching.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { compact } from '@/lib/util';
import { colors, font, radius, space } from '@/theme';

const H = 210;
// Chart text uses the same font as the rest of the app (browsers otherwise pick a serif font for SVG text).
const FONT = Platform.select({ web: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', default: undefined });

function niceTicks(min: number, max: number, count = 4, whole = false) {
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const raw = (max - min) / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  let step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) ?? 10 * mag;
  // Bars count whole things (steps, kg): never show 0.25-sized gaps that round to the same label.
  if (whole) step = Math.max(1, Math.round(step));
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, e => setW(Math.round(e.nativeEvent.layout.width))];
}

function Tooltip({ x, y, value, label, width }: { x: number; y: number; value: string; label: string; width: number }) {
  const W = 170;
  const left = Math.max(0, Math.min(width - W, x - W / 2));
  return (
    <View pointerEvents="none" style={[st.tip, { left, top: Math.max(0, y - 58), width: W }]}>
      <View style={st.tipRow}>
        <View style={st.tipKey} />
        <Text style={st.tipValue}>{value}</Text>
      </View>
      <Text style={st.tipLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function TableToggle({ headers, rows }: { headers: [string, string]; rows: [string, string][] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginTop: space.sm }}>
      <Pressable accessibilityRole="button" onPress={() => setOpen(o => !o)} hitSlop={8}>
        <Text style={st.toggle}>
          {open ? '▾ ' : '▸ '}
          {open ? t('common.hideTable') : t('common.showTable')}
        </Text>
      </Pressable>
      {open && (
        <View style={{ marginTop: space.sm }}>
          <View style={st.tr}>
            <Text style={[st.td, st.th]}>{headers[0]}</Text>
            <Text style={[st.td, st.th]}>{headers[1]}</Text>
          </View>
          {rows
            .slice()
            .reverse()
            .map((r, i) => (
              <View key={i} style={st.tr}>
                <Text style={st.td}>{r[0]}</Text>
                <Text style={st.td}>{r[1]}</Text>
              </View>
            ))}
        </View>
      )}
    </View>
  );
}

/** Lets a chart follow a finger (phones) or the mouse (computer). */
function Touch({ onMove, onEnd, children, label }: { onMove: (x: number) => void; onEnd: () => void; children: ReactNode; label: string }) {
  const xOf = (e: GestureResponderEvent) => e.nativeEvent.locationX;
  return (
    <View
      accessible
      accessibilityLabel={label}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => true}
      onResponderGrant={e => onMove(xOf(e))}
      onResponderMove={e => onMove(xOf(e))}
      onResponderRelease={onEnd}
      onResponderTerminate={onEnd}
      // mouse hover (computer)
      onPointerMove={e => {
        const n = e.nativeEvent as unknown as { offsetX?: number; locationX?: number };
        onMove(n.offsetX ?? n.locationX ?? 0);
      }}
      onPointerLeave={onEnd}>
      {children}
    </View>
  );
}

export interface Point {
  x: number; // timestamp
  y: number;
}

export function LineChart({ points, fmt, dateFmt, name, label }: { points: Point[]; fmt: (v: number) => string; dateFmt: (ms: number) => string; name: string; label: string }) {
  const { t } = useTranslation();
  const [W, onLayout] = useWidth();
  const [idx, setIdx] = useState(-1);
  const m = { l: 44, r: 62, t: 14, b: 26 };
  const pw = Math.max(1, W - m.l - m.r);
  const ph = H - m.t - m.b;
  const ys = points.map(p => p.y);
  const ticks = niceTicks(Math.min(...ys), Math.max(...ys));
  const y0 = ticks[0];
  const y1 = ticks[ticks.length - 1];
  const x0 = points[0].x;
  const x1 = points[points.length - 1].x;
  const sx = (x: number) => m.l + (x1 === x0 ? pw / 2 : ((x - x0) / (x1 - x0)) * pw);
  const sy = (y: number) => m.t + ph - ((y - y0) / (y1 - y0 || 1)) * ph;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
  const last = points[points.length - 1];
  const nX = Math.min(points.length, W < 420 ? 3 : 5);
  const xLabels: { p: Point; anchor: 'start' | 'middle' | 'end' }[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < nX; i++) {
    const p = points[Math.round((i * (points.length - 1)) / Math.max(1, nX - 1))];
    if (seen.has(p.x)) continue;
    seen.add(p.x);
    xLabels.push({ p, anchor: points.length === 1 ? 'middle' : i === 0 ? 'start' : i === nX - 1 ? 'end' : 'middle' });
  }
  const nearest = (x: number) => {
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(sx(p.x) - x) < Math.abs(sx(points[best].x) - x)) best = i;
    });
    setIdx(best);
  };
  const hot = idx >= 0 ? points[idx] : null;

  return (
    <View onLayout={onLayout}>
      {W > 0 && (
        <Touch onMove={nearest} onEnd={() => setIdx(-1)} label={label}>
          <Svg width={W} height={H}>
            {ticks.map((tk, i) => (
              <SvgText fontFamily={FONT} key={'t' + i} x={m.l - 8} y={sy(tk) + 4} fill={colors.text2} fontSize={11} textAnchor="end">
                {compact(tk)}
              </SvgText>
            ))}
            {ticks.slice(1).map((tk, i) => (
              <Line key={'g' + i} x1={m.l} x2={m.l + pw} y1={sy(tk)} y2={sy(tk)} stroke={colors.line} strokeWidth={1} />
            ))}
            <Line x1={m.l} x2={m.l + pw} y1={m.t + ph} y2={m.t + ph} stroke={colors.axis} strokeWidth={1} />
            {xLabels.map(({ p, anchor }) => (
              <SvgText fontFamily={FONT} key={'x' + p.x} x={sx(p.x)} y={H - 6} fill={colors.text2} fontSize={11} textAnchor={anchor}>
                {dateFmt(p.x)}
              </SvgText>
            ))}
            {points.length > 1 && (
              <>
                <Path d={`${d}L${sx(x1)},${m.t + ph}L${sx(x0)},${m.t + ph}Z`} fill={colors.series} opacity={0.1} />
                <Path d={d} stroke={colors.series} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              </>
            )}
            <Circle cx={sx(last.x)} cy={sy(last.y)} r={4} fill={colors.series} stroke={colors.surface} strokeWidth={2} />
            <SvgText fontFamily={FONT} x={sx(last.x) + 8} y={sy(last.y) + 4} fill={colors.text} fontSize={12} fontWeight="600">
              {fmt(last.y)}
            </SvgText>
            {hot && (
              <>
                <Line x1={sx(hot.x)} x2={sx(hot.x)} y1={m.t} y2={m.t + ph} stroke={colors.text2} strokeWidth={1} />
                <Circle cx={sx(hot.x)} cy={sy(hot.y)} r={4} fill={colors.series} stroke={colors.surface} strokeWidth={2} />
              </>
            )}
          </Svg>
          {hot && <Tooltip x={sx(hot.x)} y={sy(hot.y)} value={fmt(hot.y)} label={`${name} · ${dateFmt(hot.x)}`} width={W} />}
        </Touch>
      )}
      <TableToggle headers={[t('progress.date'), name]} rows={points.map(p => [dateFmt(p.x), fmt(p.y)])} />
    </View>
  );
}

export interface Bar {
  label: string; // short label under the column
  key: string; // longer label for the tooltip and table
  value: number;
}

export function BarChart({ bars, fmt, name, label }: { bars: Bar[]; fmt: (v: number) => string; name: string; label: string }) {
  const { t } = useTranslation();
  const [W, onLayout] = useWidth();
  const [idx, setIdx] = useState(-1);
  const m = { l: 44, r: 8, t: 22, b: 26 };
  const pw = Math.max(1, W - m.l - m.r);
  const ph = H - m.t - m.b;
  const ticks = niceTicks(0, Math.max(1, ...bars.map(b => b.value)), 4, true);
  const top = ticks[ticks.length - 1];
  const sy = (v: number) => m.t + ph - (v / top) * ph;
  const band = pw / bars.length;
  const bw = Math.min(24, band * 0.6);
  const base = m.t + ph;
  const lastBar = bars[bars.length - 1];
  const hot = idx >= 0 ? bars[idx] : null;
  const cxOf = (i: number) => m.l + band * i + band / 2;
  // Show every label if they fit, otherwise every 2nd / 3rd ... (counting back from the newest).
  const longest = Math.max(...bars.map(b => b.label.length)) * 6.5 + 8;
  const labelStep = Math.max(1, Math.ceil(longest / band));

  return (
    <View onLayout={onLayout}>
      {W > 0 && (
        <Touch
          label={label}
          onMove={x => setIdx(Math.max(0, Math.min(bars.length - 1, Math.floor((x - m.l) / band))))}
          onEnd={() => setIdx(-1)}>
          <Svg width={W} height={H}>
            {ticks.map((tk, i) => (
              <SvgText fontFamily={FONT} key={'t' + i} x={m.l - 8} y={sy(tk) + 4} fill={colors.text2} fontSize={11} textAnchor="end">
                {compact(tk)}
              </SvgText>
            ))}
            {ticks.slice(1).map((tk, i) => (
              <Line key={'g' + i} x1={m.l} x2={m.l + pw} y1={sy(tk)} y2={sy(tk)} stroke={colors.line} strokeWidth={1} />
            ))}
            {bars.map((b, i) => {
              const x = cxOf(i) - bw / 2;
              const y = sy(b.value);
              const r = Math.min(4, (base - y) / 2);
              // Rounded at the top (the data end), square at the baseline.
              const d = `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${base}Z`;
              return (
                <Path key={'b' + i} d={b.value > 0 ? d : ''} fill={i === idx ? colors.seriesHover : colors.series} />
              );
            })}
            {bars.map((b, i) =>
              (bars.length - 1 - i) % labelStep === 0 ? (
                <SvgText fontFamily={FONT} key={'l' + i} x={cxOf(i)} y={H - 6} fill={colors.text2} fontSize={11} textAnchor="middle">
                  {b.label}
                </SvgText>
              ) : null,
            )}
            <Line x1={m.l} x2={m.l + pw} y1={base} y2={base} stroke={colors.axis} strokeWidth={1} />
            {lastBar.value > 0 && (
              <SvgText fontFamily={FONT} x={cxOf(bars.length - 1)} y={sy(lastBar.value) - 6} fill={colors.text} fontSize={12} fontWeight="600" textAnchor="middle">
                {compact(lastBar.value)}
              </SvgText>
            )}
            {/* invisible strip so the whole slot reacts, not only the painted column */}
            <Rect x={m.l} y={m.t} width={pw} height={ph} fill="transparent" />
          </Svg>
          {hot && <Tooltip x={cxOf(idx)} y={Math.min(sy(hot.value), base - 4)} value={fmt(hot.value)} label={hot.key} width={W} />}
        </Touch>
      )}
      <TableToggle headers={[t('progress.period'), name]} rows={bars.map(b => [b.key, fmt(b.value)])} />
    </View>
  );
}

const st = StyleSheet.create({
  tip: { position: 'absolute', backgroundColor: colors.tooltip, borderColor: colors.line, borderWidth: 1, borderRadius: radius.sm - 2, paddingHorizontal: space.md, paddingVertical: space.sm - 2 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tipKey: { width: 12, height: 2, borderRadius: 2, backgroundColor: colors.series },
  tipValue: { color: colors.text, fontWeight: '700', fontSize: font.body },
  tipLabel: { color: colors.text2, fontSize: font.small - 1 },
  toggle: { color: colors.text2, fontSize: font.small },
  tr: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingVertical: 5 },
  td: { flex: 1, color: colors.text, fontSize: font.small + 1, fontVariant: ['tabular-nums'] },
  th: { color: colors.text2 },
});
