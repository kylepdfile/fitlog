// One food in a list: tap the row to open it, tap the round + to add it straight away.
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Grow, Txt } from './ui';

export function FoodRow({
  title,
  sub,
  onPress,
  onAdd,
  label,
  addLabel,
  addIcon = 'add',
}: {
  title: string;
  sub: string;
  onPress?: () => void;
  onAdd?: () => void;
  label: string;
  addLabel?: string;
  addIcon?: IconName;
}) {
  return (
    <View style={st.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => [st.row, pressed && { backgroundColor: colors.surface2 }]}>
        <Grow>
          <Txt numberOfLines={1} bold>
            {title}
          </Txt>
          {sub ? (
            <Txt muted small numberOfLines={1}>
              {sub}
            </Txt>
          ) : null}
        </Grow>
        {!onAdd && onPress && <Icon name="chevron" size={18} color={colors.text2} />}
      </Pressable>
      {onAdd && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addLabel ?? label}
          onPress={onAdd}
          hitSlop={6}
          style={({ pressed }) => [st.add, pressed && { opacity: 0.75, transform: [{ scale: 0.94 }] }]}>
          <Icon name={addIcon} size={20} color={colors.accentInk} />
        </Pressable>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 56,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    marginLeft: -space.sm,
    borderRadius: radius.md,
  },
  add: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
