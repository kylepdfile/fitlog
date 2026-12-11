// The little "from now to your goal" weight graph on the plan page.
import { useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { colors } from '@/theme';

// Browsers draw SVG text in a serif font unless told otherwise.
const FONT = Platform.OS === 'web' ? 'system-ui, sans-serif' : undefined;

export function PlanGraph({ fromLabel, toLabel, startLabel, endLabel, a11y }: { fromLabel: string; toLabel: string; startLabel: string; endLabel: string; a11y: string }) {
  const [w, setW] = useState(0);
  const h = 150;
  const x0 = 18;
  const x1 = Math.max(x0 + 40, w - 18);
  const y0 = 38;
  const y1 = 112;
  const mid = (x0 + x1) / 2;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={a11y} onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: h }}>
      {w > 0 && (
        <Svg width={w} height={h}>
          <Line x1={x0 - 8} y1={y1 + 18} x2={x1 + 8} y2={y1 + 18} stroke="rgba(255,255,255,0.2)" strokeWidth={1} />
          <Path d={`M${x0} ${y0} C ${mid - 20} ${y0 + 8}, ${mid + 20} ${y1 - 8}, ${x1} ${y1}`} fill="none" stroke={colors.accent} strokeWidth={4} strokeLinecap="round" />
          <Circle cx={x0} cy={y0} r={7} fill="#ffffff" stroke={colors.accent} strokeWidth={3} />
          <Circle cx={x1} cy={y1} r={7} fill={colors.good} stroke="#ffffff" strokeWidth={3} />
          <SvgText fontFamily={FONT} x={x0 - 6} y={y0 - 16} fill="#ffffff" fontSize={14} fontWeight="700">
            {fromLabel}
          </SvgText>
          <SvgText fontFamily={FONT} x={x1 + 6} y={y1 - 16} fill="#ffffff" fontSize={14} fontWeight="700" textAnchor="end">
            {toLabel}
          </SvgText>
          <SvgText fontFamily={FONT} x={x0 - 8} y={h - 2} fill="rgba(255,255,255,0.8)" fontSize={12}>
            {startLabel}
          </SvgText>
          <SvgText fontFamily={FONT} x={x1 + 8} y={h - 2} fill="rgba(255,255,255,0.8)" fontSize={12} textAnchor="end">
            {endLabel}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}
