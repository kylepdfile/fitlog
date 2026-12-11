// Real-photo answers for the Plans questions (gym, home, foods…), small photo thumbnails, and the
// page layout the question screens share (back button, progress bars, big button at the bottom).
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoBackground } from '@/look/backgrounds';
import { PLAN_PHOTOS, type PlanPhoto } from '@/plan/photos';
import { colors, font, maxWidth, photoTextShadow, radius, space } from '@/theme';
import { Icon } from './Icon';

function Tick() {
  return (
    <View style={st.tick}>
      <Icon name="check" size={16} color={colors.accentInk} />
    </View>
  );
}

/** A wide photo answer with a title and a short line under it (e.g. "At the gym"). */
export function PhotoCard({ photo, label, sub, selected, onPress }: { photo: PlanPhoto; label: string; sub?: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={sub ? `${label}. ${sub}` : label}
      onPress={onPress}
      style={({ pressed }) => [st.card, selected && st.on, pressed && { opacity: 0.88 }]}>
      <Image source={PLAN_PHOTOS[photo]} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={st.cardShade}>
        <Text style={st.cardLabel}>{label}</Text>
        {sub ? <Text style={st.cardSub}>{sub}</Text> : null}
      </View>
      {selected && <Tick />}
    </Pressable>
  );
}

/** A photo answer for a grid of choices (foods, meals, equipment). */
export function PhotoTile({ photo, label, selected, onPress, height = 104 }: { photo: PlanPhoto; label: string; selected: boolean; onPress: () => void; height?: number }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [st.tile, { height }, selected && st.on, pressed && { opacity: 0.88 }]}>
      <Image source={PLAN_PHOTOS[photo]} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={st.tileShade}>
        <Text style={st.tileLabel} numberOfLines={2}>
          {label}
        </Text>
      </View>
      {selected && <Tick />}
    </Pressable>
  );
}

/** A grid of photo tiles, `cols` across. */
export function PhotoGrid({ cols, children }: { cols: number; children: ReactNode[] }) {
  return (
    <View style={st.grid}>
      {children.map((c, i) => (
        <View key={i} style={{ width: `${100 / cols}%`, padding: 4 }}>
          {c}
        </View>
      ))}
    </View>
  );
}

export function Thumb({ photo, size = 48, rounded = 10 }: { photo: PlanPhoto; size?: number; rounded?: number }) {
  return <Image source={PLAN_PHOTOS[photo]} style={{ width: size, height: size, borderRadius: rounded }} contentFit="cover" accessible={false} />;
}

/** The page around each question: back, "1 of 3" bars, the question, and a big button at the bottom. */
export function QuestionPage({
  step,
  of,
  title,
  sub,
  onBack,
  children,
  buttons,
}: {
  step?: number;
  of?: number;
  title: string;
  sub?: string;
  onBack: () => void;
  children: ReactNode;
  buttons: ReactNode;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <PhotoBackground />
      <View style={[st.top, { paddingTop: insets.top + space.sm }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={onBack} style={st.roundBtn} hitSlop={6}>
          <Icon name="back" size={22} />
        </Pressable>
        {step !== undefined && of !== undefined ? (
          <>
            <View style={st.bars} accessibilityLabel={t('planMaker.stepOf', { n: step, of })}>
              {Array.from({ length: of }, (_, i) => (
                <View key={i} style={[st.bar, i < step && { backgroundColor: colors.accent }]} />
              ))}
            </View>
            <Text style={st.count}>{t('planMaker.stepOf', { n: step, of })}</Text>
          </>
        ) : (
          <View style={{ flex: 1 }} />
        )}
      </View>
      <ScrollView contentContainerStyle={st.scroll}>
        <View style={st.inner}>
          <Text style={st.h1} accessibilityRole="header">
            {title}
          </Text>
          {sub ? <Text style={st.lead}>{sub}</Text> : null}
          <View style={{ marginTop: space.md }}>{children}</View>
        </View>
      </ScrollView>
      <View style={[st.bottom, { paddingBottom: insets.bottom + space.lg }]}>{buttons}</View>
    </View>
  );
}

/** Small question title on a photo page (e.g. "Which days?"). */
export function QTitle({ children }: { children: ReactNode }) {
  return <Text style={st.qTitle}>{children}</Text>;
}

export const planPageStyles = StyleSheet.create({
  bigBtn: { minHeight: 56, borderRadius: radius.xl },
  note: { color: colors.onPhoto, fontSize: font.small + 1, lineHeight: 20, marginBottom: space.sm, ...photoTextShadow },
});

const st = StyleSheet.create({
  tick: { position: 'absolute', top: 8, right: 8, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  on: { borderColor: colors.accent, borderWidth: 2 },
  card: { height: 132, borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: colors.glassLine, marginBottom: space.md, justifyContent: 'flex-end', backgroundColor: colors.surface },
  cardShade: { backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: space.lg, paddingVertical: space.sm },
  cardLabel: { color: colors.text, fontSize: 19, fontWeight: '800', ...photoTextShadow },
  cardSub: { color: colors.text, fontSize: font.small, fontWeight: '600', ...photoTextShadow },
  tile: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.glassLine, justifyContent: 'flex-end', backgroundColor: colors.surface },
  tileShade: { backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 4, paddingVertical: 5 },
  tileLabel: { color: colors.text, fontSize: font.small, fontWeight: '700', textAlign: 'center', ...photoTextShadow },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.sm },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(15,17,21,0.5)', alignItems: 'center', justifyContent: 'center' },
  bars: { flex: 1, flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  count: { color: colors.text, fontSize: font.small, fontWeight: '600', ...photoTextShadow },
  scroll: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  inner: { width: '100%', maxWidth, alignSelf: 'center' },
  h1: { color: colors.text, fontSize: 28, fontWeight: '800', marginTop: space.sm, ...photoTextShadow },
  lead: { color: colors.onPhoto, fontSize: font.body, lineHeight: 21, marginTop: space.sm, ...photoTextShadow },
  qTitle: { color: colors.text, fontSize: font.body, fontWeight: '700', marginTop: space.md, marginBottom: space.sm, ...photoTextShadow },
  bottom: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm, width: '100%', maxWidth: maxWidth + space.lg * 2, alignSelf: 'center' },
});
