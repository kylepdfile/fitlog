// The floating rest-timer bar shown above the tab bar while you rest between sets.
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { clock } from '@/lib/util';
import { useApp } from '@/store/useApp';
import { useNow, useTimers } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';
import { Button } from './ui';

export const REST_BAR_HEIGHT = 112;

export function RestBar({ bottom }: { bottom: number }) {
  const { t } = useTranslation();
  const rest = useTimers(s => s.rest);
  const addRest = useTimers(s => s.addRest);
  const stopRest = useTimers(s => s.stopRest);
  const now = useNow(rest.endAt > 0);
  const path = usePathname();
  // The one-at-a-time workout view shows its own big rest timer.
  const bigTimerShown = useApp(s => !!s.active && (s.settings.workoutView ?? 'focus') === 'focus') && path === '/workout';
  if (!rest.endAt || bigTimerShown) return null;
  const left = (rest.endAt - now) / 1000;
  const done = left <= 0;
  const pct = done ? 100 : Math.max(0, Math.min(100, (1 - left / rest.total) * 100));

  return (
    <View style={[st.bar, { bottom }, done && { borderColor: colors.good }]} accessibilityLiveRegion="polite">
      <View style={st.row}>
        <Text style={st.label}>{t('timer.restLabel')}</Text>
        <Text style={st.time}>{done ? t('timer.go') : clock(left)}</Text>
      </View>
      <View style={st.track}>
        <View style={[st.fill, { width: `${pct}%`, backgroundColor: done ? colors.good : colors.accent }]} />
      </View>
      <View style={[st.row, { justifyContent: 'flex-end' }]}>
        <Button small variant="ghost" title="−15s" label={`${t('timer.restLabel')} −15 ${t('common.sec')}`} onPress={() => addRest(-15)} />
        <Button small variant="ghost" title="+15s" label={`${t('timer.restLabel')} +15 ${t('common.sec')}`} onPress={() => addRest(15)} />
        <Button small title={t('common.stop')} onPress={stopRest} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    maxWidth: 560,
    alignSelf: 'center',
    marginHorizontal: 'auto',
    backgroundColor: colors.surface2,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: space.md,
    gap: space.sm,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { color: colors.text2, fontSize: font.small },
  time: { color: colors.text, fontSize: font.h1, fontWeight: '800', fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: '100%' },
});
