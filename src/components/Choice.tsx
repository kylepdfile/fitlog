// Big tap-to-pick answers and rows of small option chips, used by the welcome questions.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, radius, space } from '@/theme';
import { Icon, type IconName } from './Icon';

const picked = { borderColor: colors.accent, borderWidth: 2, backgroundColor: 'rgba(255,122,61,0.26)' } as const;

/** One big answer button (e.g. "Lose some weight"). */
export function Choice({ label, sub, icon, selected, onPress }: { label: string; sub?: string; icon?: IconName; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={sub ? `${label}. ${sub}` : label}
      onPress={onPress}
      style={({ pressed }) => [st.choice, selected && picked, pressed && { opacity: 0.85 }]}>
      {icon && <Icon name={icon} size={24} color={selected ? colors.accent : colors.text} />}
      <View style={{ flex: 1 }}>
        <Text style={st.choiceText}>{label}</Text>
        {sub ? <Text style={st.sub}>{sub}</Text> : null}
      </View>
      {selected && <Icon name="check" size={22} color={colors.accent} />}
    </Pressable>
  );
}

/** A row of small options where one can be picked (e.g. "0 to 2 / 3 to 4 / 5 or more"). */
export function Chips<T extends string | number>({ value, options, onChange, wrap }: { value: T | undefined; options: { value: T; label: string; sub?: string }[]; onChange: (v: T) => void; wrap?: boolean }) {
  return (
    <View style={[st.chips, wrap && { flexWrap: 'wrap' }]} accessibilityRole="radiogroup">
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.sub ? `${o.label}. ${o.sub}` : o.label}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => [st.chip, wrap && { flexBasis: '46%' }, on && picked, pressed && { opacity: 0.85 }]}>
            <Text style={st.chipText} numberOfLines={2}>
              {o.label}
            </Text>
            {o.sub ? <Text style={[st.sub, { color: on ? '#ffc4a6' : colors.text2, textAlign: 'center' }]}>{o.sub}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** A see-through box around a question. */
export function QuestionBox({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={st.box}>
      {title ? <Text style={st.boxTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  choice: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.glassLine,
    backgroundColor: colors.glass,
    marginBottom: space.md,
  },
  choiceText: { color: colors.text, fontSize: font.title, fontWeight: '600' },
  sub: { color: colors.text2, fontSize: font.small, marginTop: 2 },
  chips: { flexDirection: 'row', gap: space.sm },
  chip: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { color: colors.text, fontSize: font.body, fontWeight: '600', textAlign: 'center' },
  box: { backgroundColor: colors.glass, borderColor: colors.glassLine, borderWidth: 1, borderRadius: radius.xl, padding: space.lg, marginBottom: space.md, gap: space.md },
  boxTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
});
