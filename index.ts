// The app's starting point: the normal screens (expo-router), plus the home screen widgets, which Android
// can wake in the background without opening the app.
import 'expo-router/entry';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './src/widgets/update';

if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);
