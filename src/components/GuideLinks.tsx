// Ways into an exercise's "How to do it" guide: a button with a little picture of the figure (workout
// screen) and a small (i) button next to exercise names (lists). Both show nothing for exercises without a guide.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { guideFor, hasGuide } from '@/guides';
import { colors, font, radius, space } from '@/theme';
import { Icon } from './Icon';
import { IconButton } from './ui';

export const openGuide = (exerciseId: string) => router.push({ pathname: '/guide/[id]', params: { id: exerciseId } });

export function HowToButton({ exerciseId, name }: { exerciseId: string; name: string }) {
  const { t } = useTranslation();
  const g = guideFor(exerciseId);
  if (!g) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('guide.howToFor', { name })}
      onPress={() => openGuide(exerciseId)}
      style={({ pressed }) => [st.how, pressed && { opacity: 0.85 }]}>
      <Image source={g.media.still} style={st.thumb} contentFit="cover" />
      <Text style={st.howText} numberOfLines={1}>
        {t('guide.howTo')}
      </Text>
      <Icon name="chevron" size={20} color={colors.text2} />
    </Pressable>
  );
}

export function GuideInfo({ exerciseId, name }: { exerciseId: string; name: string }) {
  const { t } = useTranslation();
  if (!hasGuide(exerciseId)) return null;
  return <IconButton icon="info" size={20} color={colors.text2} label={t('guide.howToFor', { name })} onPress={() => openGuide(exerciseId)} />;
}

const st = StyleSheet.create({
  how: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, padding: space.xs, paddingRight: space.md, borderRadius: radius.md, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line, marginBottom: space.md },
  thumb: { width: 60, height: 48, borderRadius: radius.sm, backgroundColor: '#363c4c' },
  howText: { color: colors.text, fontSize: font.body, fontWeight: '700', flex: 1 },
});
