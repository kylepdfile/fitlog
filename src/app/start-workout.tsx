// Opened by the "Start" button on the home screen workout widget: starts that plan day, then shows the
// Workout tab. If a workout is already going, it just shows that one.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { planDayWorkout } from '@/lib/workouts';
import { useApp } from '@/store/useApp';
import { colors } from '@/theme';

export default function StartWorkout() {
  const { plan, day } = useLocalSearchParams<{ plan?: string; day?: string }>();
  useEffect(() => {
    const s = useApp.getState();
    const w = plan && day && !s.active ? planDayWorkout(plan, day) : undefined;
    if (w) s.startWorkout(w.name, w.entries, plan, day);
    router.replace('/(tabs)/workout');
  }, [plan, day]);
  return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
}
