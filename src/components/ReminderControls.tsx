// Small controls used on the Reminders page, plus the Reminders card on the Settings page.
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, Switch, Text } from 'react-native';

import { Button, Card, CardTitle, Row, Txt } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { remindersOn, useReminders } from '@/reminders/useReminders';
import { colors, font, radius, space } from '@/theme';

/** An on/off switch in the app's colours. */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      accessibilityLabel={label}
      trackColor={{ true: colors.accent, false: colors.line }}
      thumbColor={Platform.OS === 'ios' ? undefined : value ? colors.text : colors.text2}
      ios_backgroundColor={colors.line}
    />
  );
}

const toDate = (min: number) => new Date(2000, 0, 1, Math.floor(min / 60), min % 60);
export const timeText = (min: number) => toDate(min).toLocaleTimeString(deviceLocale(), { hour: '2-digit', minute: '2-digit' });

/** Shows a time (minutes after midnight); tapping it opens the phone's clock picker. */
export function TimeButton({ value, onChange, label }: { value: number; onChange: (min: number) => void; label: string }) {
  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        value={toDate(value)}
        mode="time"
        display="compact"
        themeVariant="dark"
        accentColor={colors.accent}
        accessibilityLabel={label}
        onChange={(e, d) => {
          if (e.type === 'set' && d) onChange(d.getHours() * 60 + d.getMinutes());
        }}
      />
    );
  }
  const open = () => {
    if (Platform.OS !== 'android') return;
    DateTimePickerAndroid.open({
      value: toDate(value),
      mode: 'time',
      is24Hour: true,
      onChange: (e, d) => {
        if (e.type === 'set' && d) onChange(d.getHours() * 60 + d.getMinutes());
      },
    });
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${timeText(value)}`} onPress={open} style={st.time}>
      <Text style={st.timeText}>{timeText(value)}</Text>
    </Pressable>
  );
}

/** A round button for picking a day of the week. */
export function DayChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[st.day, on && st.dayOn]}>
      <Text style={[st.dayText, on && { color: colors.accentInk, fontWeight: '700' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {label}
      </Text>
    </Pressable>
  );
}

/** The Reminders card on the Settings page. */
export function RemindersSettings() {
  const { t } = useTranslation();
  const r = useReminders();
  const count = remindersOn(r);
  return (
    <Card>
      <CardTitle icon="bell">{t('reminders.title')}</CardTitle>
      <Txt muted small style={{ marginBottom: space.md }}>
        {count ? t('reminders.settingsOn', { count, coach: t(`reminders.coaches.${r.coach}`) }) : t('reminders.settingsOff')}
      </Txt>
      <Row>
        <Button small icon="bell" title={t('reminders.setUp')} onPress={() => router.push('/reminders')} />
      </Row>
    </Card>
  );
}

const st = StyleSheet.create({
  time: {
    minHeight: 40,
    minWidth: 84,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: { color: colors.text, fontSize: font.body, fontWeight: '600', fontVariant: ['tabular-nums'] },
  day: {
    flex: 1,
    minWidth: 38,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  dayOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  dayText: { color: colors.text2, fontSize: font.small },
});
