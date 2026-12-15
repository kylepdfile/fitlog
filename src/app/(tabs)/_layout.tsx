// The tab bar along the bottom (Today, Workout, Plans, Challenges, Progress) and the floating rest timer.
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { RestBar } from '@/components/RestBar';
import { colors } from '@/theme';

const TAB_BAR_HEIGHT = 60;

export default function TabLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const tab = (name: string, title: string, icon: IconName) => (
    <Tabs.Screen
      name={name}
      options={{
        title,
        tabBarIcon: ({ color, focused }) => <Icon name={icon} size={24} color={focused ? colors.accent : String(color ?? colors.text2)} />,
      }}
    />
  );
  const barHeight = TAB_BAR_HEIGHT + (Platform.OS === 'web' ? 0 : insets.bottom);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.text2,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line, height: barHeight, paddingTop: 6 },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          sceneStyle: { backgroundColor: colors.bg },
        }}>
        {tab('index', t('tabs.today'), 'today')}
        {tab('workout', t('tabs.workout'), 'workout')}
        {tab('plans', t('tabs.plans'), 'plans')}
        {tab('challenges', t('tabs.challenges'), 'trophy')}
        {tab('progress', t('tabs.progress'), 'progress')}
      </Tabs>
      <RestBar bottom={barHeight + 10} />
    </View>
  );
}
