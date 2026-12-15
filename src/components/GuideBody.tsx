// The content of an exercise's "How to do it" guide: a moving 3D figure (main muscles in red), the muscles it
// works, short steps, tips, what to avoid, and an easier and a harder option. Used by the guide screen and
// inside the "Add exercise" list.
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';

import { guideFor, guideIdForName } from '@/guides';
import { useExName } from '@/lib/names';
import { findExercise, useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';
import { Icon } from './Icon';
import { Card, CardTitle, Tag, Txt } from './ui';

/** The figure: plays on its own; Pause swaps in a still picture. Starts paused if the phone asks for less motion. */
function Figure({ anim, still, hold, label }: { anim: number; still: number; hold?: boolean; label: string }) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(less => live && less && setPlaying(false))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <Image source={playing || hold ? anim : still} style={st.figure} contentFit="cover" accessibilityLabel={label} accessible />
      <View style={st.cue}>
        <Txt muted small style={{ flex: 1 }}>
          {t('guide.redNote')}
        </Txt>
        {hold ? (
          <Text style={st.hold}>{t('guide.hold')}</Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playing ? t('guide.pause') : t('guide.play')}
            onPress={() => setPlaying(p => !p)}
            hitSlop={6}
            style={({ pressed }) => [st.pp, pressed && { opacity: 0.8 }]}>
            <Icon name={playing ? 'pause' : 'play'} size={16} />
            <Text style={st.ppText}>{playing ? t('guide.pause') : t('guide.play')}</Text>
          </Pressable>
        )}
      </View>
    </Card>
  );
}

function Level({ label, name, why, onOpen }: { label: string; name: string; why: string; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const exName = useExName();
  const custom = useApp(s => s.customExercises);
  const id = guideIdForName(name);
  const shown = id ? exName(findExercise(id, custom)) : name;
  const body = (
    <>
      <Text style={st.levelLabel}>{label}</Text>
      <Text style={st.levelName}>{shown}</Text>
      <Text style={st.levelWhy}>{why}</Text>
      {id && <Text style={st.levelLink}>{t('guide.seeGuide')} ›</Text>}
    </>
  );
  if (!id) return <View style={st.level}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${shown}. ${why}. ${t('guide.seeGuide')}`}
      onPress={() => onOpen(id)}
      style={({ pressed }) => [st.level, pressed && { backgroundColor: colors.line }]}>
      {body}
    </Pressable>
  );
}

function Bullets({ items, kind }: { items: string[]; kind: 'ok' | 'no' }) {
  return (
    <View style={{ gap: space.sm }}>
      {items.map((s, i) => (
        <View key={i} style={st.bullet}>
          <View style={[st.mark, { backgroundColor: kind === 'ok' ? 'rgba(83,197,86,0.16)' : 'rgba(235,98,99,0.16)' }]}>
            <Icon name={kind === 'ok' ? 'check' : 'close'} size={14} color={kind === 'ok' ? colors.good : colors.critical} />
          </View>
          <Txt style={{ flex: 1 }}>{s}</Txt>
        </View>
      ))}
    </View>
  );
}

/** onOpen: show another exercise's guide (from the Easier / Harder suggestions). */
export function GuideBody({ exerciseId, onOpen }: { exerciseId: string; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const exName = useExName();
  const custom = useApp(s => s.customExercises);
  const g = guideFor(exerciseId);
  if (!g) return <Txt>{t('guide.none')}</Txt>;
  const name = exName(findExercise(g.id, custom));

  return (
    <>
      <View style={st.tags}>
        {g.tags.map(x => (
          <Tag key={x}>{x}</Tag>
        ))}
      </View>

      <Figure key={g.id} anim={g.media.anim} still={g.media.still} hold={g.hold} label={t('guide.figure', { name })} />

      <Card>
        <CardTitle>{t('guide.muscles')}</CardTitle>
        <View style={st.mus}>
          {g.main.map(m => (
            <View key={m} style={[st.chip, st.chipMain]}>
              <Text style={[st.chipText, { color: colors.text }]}>{m}</Text>
            </View>
          ))}
          {g.also.map(m => (
            <View key={m} style={st.chip}>
              <Text style={st.chipText}>{m}</Text>
            </View>
          ))}
        </View>
        <Txt muted small style={{ marginTop: space.sm }}>
          {t('guide.mainNote')}
        </Txt>
      </Card>

      <Card>
        <CardTitle>{t('guide.steps')}</CardTitle>
        <View style={{ gap: space.md }}>
          {g.steps.map((s, i) => (
            <View key={i} style={st.bullet}>
              <View style={st.num}>
                <Text style={st.numText}>{i + 1}</Text>
              </View>
              <Txt style={{ flex: 1 }}>{s}</Txt>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <CardTitle>{t('guide.tips')}</CardTitle>
        <Bullets items={g.tips} kind="ok" />
      </Card>

      <Card>
        <CardTitle>{t('guide.avoid')}</CardTitle>
        <Bullets items={g.avoid} kind="no" />
      </Card>

      <Card>
        <CardTitle>{t('guide.level')}</CardTitle>
        <View style={st.levels}>
          <Level label={t('guide.easier')} name={g.easier} why={g.easierWhy} onOpen={onOpen} />
          <Level label={t('guide.harder')} name={g.harder} why={g.harderWhy} onOpen={onOpen} />
        </View>
      </Card>

      <Text style={st.safe}>{t('guide.safe')}</Text>
    </>
  );
}


const st = StyleSheet.create({
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  figure: { width: '100%', aspectRatio: 640 / 512, backgroundColor: '#363c4c' },
  cue: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md },
  pp: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line },
  ppText: { color: colors.text, fontSize: font.small + 1, fontWeight: '700' },
  hold: { color: colors.accent, fontSize: font.small + 1, fontWeight: '700' },
  mus: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line },
  chipMain: { backgroundColor: 'rgba(255,122,61,0.18)', borderColor: colors.accent },
  chipText: { color: colors.text2, fontSize: font.small + 1, fontWeight: '600' },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accentInk, fontWeight: '800', fontSize: font.small },
  mark: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  levels: { flexDirection: 'row', gap: space.sm },
  level: { flex: 1, backgroundColor: colors.surface2, borderRadius: radius.md, padding: space.md, gap: 2 },
  levelLabel: { color: colors.text2, fontSize: font.small - 1, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  levelName: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  levelWhy: { color: colors.text2, fontSize: font.small },
  levelLink: { color: colors.accent, fontSize: font.small, fontWeight: '700', marginTop: space.xs },
  safe: { color: colors.onPhoto, fontSize: font.small, textAlign: 'center', marginTop: space.sm },
});
