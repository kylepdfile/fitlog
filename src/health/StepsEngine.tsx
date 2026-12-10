// Keeps the step count fresh: reads it when the app opens, when it comes back to the
// front, and every few minutes while it is open.
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { refreshSteps, useAutoSteps } from './useAutoSteps';

const EVERY_MS = 3 * 60 * 1000;

export function StepsEngine() {
  const enabled = useAutoSteps(s => s.enabled);

  useEffect(() => {
    if (Platform.OS !== 'android' || !enabled) return;
    void refreshSteps();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void refreshSteps();
    }, EVERY_MS);
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') void refreshSteps();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [enabled]);

  return null;
}
