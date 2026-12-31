// Puts the app's widgets on the phone's home screen and takes them off again (Android).
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { getWidgetInfo, requestPinWidget } from 'react-native-android-widget';

import WidgetSwitch from '../../modules/widget-switch';
import { addWidget, removeWidget, type Phone } from './switchFlow';
import { WIDGET_NAMES, type WidgetName } from './Widgets';

/** iPhone and web have no home screen widgets (yet). */
export const canHaveWidgets = Platform.OS === 'android';

/** Xiaomi, Redmi and POCO phones block the "Add to home screen" pop-up until you allow it in the phone's settings. */
export const isXiaomi = Platform.OS === 'android' && /xiaomi|redmi|poco/i.test(`${Platform.constants.Manufacturer} ${Platform.constants.Brand}`);

const phone: Phone = {
  setOn: async (name, on) => {
    if (!WidgetSwitch) throw new Error('This phone cannot switch widgets');
    await WidgetSwitch.setOn(name, on);
  },
  ask: name => requestPinWidget({ widgetName: name }),
  count: async name => (await getWidgetInfo(name)).length,
  inFront: () => AppState.currentState === 'active',
  onCovered: fn => {
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') fn();
    });
    return () => sub.remove();
  },
  wait: ms => new Promise(done => setTimeout(done, ms)),
};

/** Opens the phone's own pop-up to add a widget, and says how it went. */
export const addToHomeScreen = (name: WidgetName) => addWidget(phone, name);

/** Takes a widget off the home screen. False if the phone didn't do it. */
export const takeOffHomeScreen = (name: WidgetName) => removeWidget(phone, name);

export type OnHome = Record<WidgetName, boolean>;

/** Which widgets are on the home screen (null until the phone has answered). Looks again each time the page comes back. */
export function useWidgetsOnHome() {
  const [on, setOn] = useState<OnHome | null>(null);
  const refresh = useCallback(async () => {
    if (!canHaveWidgets) return;
    try {
      const counts = await Promise.all(WIDGET_NAMES.map(phone.count));
      setOn(Object.fromEntries(WIDGET_NAMES.map((name, i) => [name, counts[i] > 0])) as OnHome);
    } catch {
      // The phone didn't answer: keep what we had.
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void refresh();
      const sub = AppState.addEventListener('change', state => {
        if (state === 'active') void refresh();
      });
      return () => sub.remove();
    }, [refresh]),
  );
  return { on, refresh };
}
