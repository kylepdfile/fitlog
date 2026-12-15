'use no memo';
// Keeps the home screen widgets up to date: from the app when something changes, and in the background
// (Android wakes the app's JavaScript for widget taps and the every-30-minutes refresh).
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { requestWidgetUpdate, type WidgetTaskHandler } from 'react-native-android-widget';

import { refreshSteps } from '@/health/useAutoSteps';
import { useApp } from '@/store/useApp';
import { widgetNumbers } from './data';
import { WIDGET_NAMES, widgetFor } from './Widgets';

const unit = () => useApp.getState().settings.energyUnit ?? 'kcal';

/** Redraws every widget on the home screen (does nothing if none are added). */
export async function updateAllWidgets() {
  if (Platform.OS !== 'android') return;
  const n = widgetNumbers(useApp.getState());
  for (const name of WIDGET_NAMES) {
    try {
      await requestWidgetUpdate({ widgetName: name, renderWidget: info => widgetFor(name, n, info, unit()) });
    } catch {
      // A widget that can't be drawn right now just keeps its last picture.
    }
  }
}

/** Waits until the saved data is loaded (in the background the app starts from nothing). */
function loaded(): Promise<void> {
  if (useApp.getState().hydrated) return Promise.resolve();
  return new Promise(resolve => {
    const stop = useApp.subscribe(s => {
      if (s.hydrated) {
        stop();
        resolve();
      }
    });
    setTimeout(() => {
      stop();
      resolve();
    }, 5000);
  });
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

export const widgetTaskHandler: WidgetTaskHandler = async ({ widgetInfo, widgetAction, clickAction, renderWidget }) => {
  if (widgetAction === 'WIDGET_DELETED') return;
  await loaded();
  if (widgetAction === 'WIDGET_CLICK' && clickAction === 'ADD_WATER') {
    const s = useApp.getState();
    s.addWater(s.settings.glassMl);
    await updateAllWidgets(); // the Today widget shows water too
    await wait(400); // give the save a moment to finish before Android may stop the app again
    return;
  }
  if (widgetAction === 'WIDGET_UPDATE') {
    // The regular refresh: read the latest steps from the phone first (if automatic steps are on).
    await Promise.race([refreshSteps(), wait(8000)]);
  }
  renderWidget(widgetFor(widgetInfo.widgetName, widgetNumbers(useApp.getState()), widgetInfo, unit()));
};

/** Lives in the app: redraws the widgets a moment after anything they show changes. */
export function WidgetEngine() {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const soon = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void updateAllWidgets(), 1500);
    };
    soon();
    const stop = useApp.subscribe((s, p) => {
      if (s.days !== p.days || s.workouts !== p.workouts || s.active !== p.active || s.settings !== p.settings || s.plans !== p.plans || s.currentPlan !== p.currentPlan || s.mealPlan !== p.mealPlan) soon();
    });
    const sub = AppState.addEventListener('change', st => {
      if (st !== 'active') void updateAllWidgets();
    });
    return () => {
      stop();
      sub.remove();
      if (timer) clearTimeout(timer);
    };
  }, []);
  return null;
}
