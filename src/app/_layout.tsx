// The frame around the whole app: loads saved data, sets the language, runs the timers, cloud sync, step counting, reminders, badge celebrations and home screen widgets, shows pop-up messages.
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { BadgeEngine } from '@/badges/BadgeEngine';
import { ChallengeEngine } from '@/challenges/ChallengeEngine';
import { ToastHost } from '@/components/ui';
import { applyLanguage } from '@/i18n';
import { ReminderEngine } from '@/reminders/ReminderEngine';
import { useApp } from '@/store/useApp';
import { StepsEngine } from '@/health/StepsEngine';
import { SyncEngine } from '@/sync/SyncEngine';
import { TimerEngine } from '@/timers/TimerEngine';
import { colors } from '@/theme';
import { WidgetEngine } from '@/widgets/update';

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.line, primary: colors.accent },
};

export default function RootLayout() {
  const hydrated = useApp(s => s.hydrated);
  const language = useApp(s => s.settings.language);

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);
  useEffect(() => applyLanguage(language), [language]);

  if (!hydrated) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <KeyboardProvider preload={false}>
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="account" />
        <Stack.Screen name="reminders" />
        <Stack.Screen name="timer" />
        <Stack.Screen name="photo" options={{ animation: 'fade' }} />
        <Stack.Screen name="check-in" />
        <Stack.Screen name="plan/[id]" />
        <Stack.Screen name="guide/[id]" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="start-workout" options={{ animation: 'none' }} />
      </Stack>
      <TimerEngine />
      <SyncEngine />
      <StepsEngine />
      <ReminderEngine />
      <BadgeEngine />
      <ChallengeEngine />
      <WidgetEngine />
      <ToastHost />
    </ThemeProvider>
    </KeyboardProvider>
  );
}
