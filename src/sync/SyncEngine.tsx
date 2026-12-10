// Runs in the background while the app is open: decides WHEN to sync.
// - right after signing in or opening the app
// - 2 seconds after something changes
// - when the app comes back to the front, when the internet comes back, and every 2 minutes
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { useApp } from '@/store/useApp';
import { startAuth } from './account';
import { syncNow, useSync } from './sync';

const CHANGE_DELAY_MS = 2000;
const REGULAR_MS = 120_000;

export function SyncEngine() {
  const userId = useSync(s => s.session?.user.id);

  useEffect(() => startAuth(), []);

  useEffect(() => {
    if (!userId) return;
    void syncNow();

    let timer: ReturnType<typeof setTimeout> | undefined;
    const stopWatching = useApp.subscribe((s, prev) => {
      if (s.sync.dirty !== prev.sync.dirty && Object.keys(s.sync.dirty).length) {
        clearTimeout(timer);
        timer = setTimeout(() => void syncNow(), CHANGE_DELAY_MS);
      }
    });
    const appState = AppState.addEventListener('change', st => {
      if (st === 'active') void syncNow();
    });
    const regular = setInterval(() => {
      if (AppState.currentState === 'active') void syncNow();
    }, REGULAR_MS);
    const online = () => void syncNow();
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('online', online);

    return () => {
      stopWatching();
      clearTimeout(timer);
      appState.remove();
      clearInterval(regular);
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('online', online);
    };
  }, [userId]);

  return null;
}
