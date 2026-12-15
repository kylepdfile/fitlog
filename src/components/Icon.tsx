// One icon component for the whole app. Uses SF Symbols on iPhone and Material Symbols on Android and web.
import { SymbolView } from 'expo-symbols';

import { colors } from '@/theme';

const ICONS = {
  today: { ios: 'house.fill', android: 'home', web: 'home' },
  workout: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' },
  plans: { ios: 'list.bullet.clipboard', android: 'assignment', web: 'assignment' },
  progress: { ios: 'chart.line.uptrend.xyaxis', android: 'show_chart', web: 'show_chart' },
  timer: { ios: 'timer', android: 'timer', web: 'timer' },
  settings: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  remove: { ios: 'minus', android: 'remove', web: 'remove' },
  delete: { ios: 'trash', android: 'delete', web: 'delete' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  water: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' },
  steps: { ios: 'figure.walk', android: 'directions_walk', web: 'directions_walk' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  heart: { ios: 'heart.text.square', android: 'monitor_heart', web: 'monitor_heart' },
  food: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
  scale: { ios: 'scalemass.fill', android: 'monitor_weight', web: 'monitor_weight' },
  trophy: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause', web: 'pause' },
  stop: { ios: 'stop.fill', android: 'stop', web: 'stop' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  fire: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
  account: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
  barcode: { ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' },
  torch: { ios: 'flashlight.on.fill', android: 'flashlight_on', web: 'flashlight_on' },
  bell: { ios: 'bell.fill', android: 'notifications', web: 'notifications' },
  mic: { ios: 'mic.fill', android: 'mic', web: 'mic' },
  trendDown: { ios: 'chart.line.downtrend.xyaxis', android: 'trending_down', web: 'trending_down' },
  favorite: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  balance: { ios: 'equal.circle', android: 'balance', web: 'balance' },
  meal: { ios: 'takeoutbag.and.cup.and.straw', android: 'lunch_dining', web: 'lunch_dining' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  okCircle: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <SymbolView name={ICONS[name] as never} size={size} tintColor={color} />;
}
