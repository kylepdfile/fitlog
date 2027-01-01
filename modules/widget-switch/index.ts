// Switches one of the app's own home screen widgets on or off (Android only).
// The app-side code that uses it is src/widgets/homeScreen.ts.
import { requireOptionalNativeModule } from 'expo';

type WidgetSwitch = {
  /** Off: the widget leaves the home screen and the phone's widget list. On: it can be added again. */
  setOn(name: string, on: boolean): Promise<void>;
  /** Xiaomi, Redmi and POCO: opens the app's own page with permissions. False if this phone has no such page. */
  openPermissions(): Promise<boolean>;
};

/** Null where it doesn't exist: iPhone, web and Expo Go. */
export default requireOptionalNativeModule<WidgetSwitch>('WidgetSwitch');
