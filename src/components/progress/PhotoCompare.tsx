// Before and after on Progress: an older photo next to your newest one, for the front, side or back.
// The photos stay on this phone (see photos/usePhotos.ts).
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Card, CardTitle, confirm, Empty } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useUnits } from '@/lib/names';
import { dayKey, keyToMs, kgTo, shortDate } from '@/lib/util';
import { POSES, usePhotos, type Photo, type Pose } from '@/photos/usePhotos';
import { useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';

function Shot({ p, label, sub, accent, date, onDelete, deleteHint }: { p: Photo; label: string; sub: string; accent?: boolean; date: string; onDelete: () => void; deleteHint: string }) {
  return (
    <Pressable style={st.photo} onLongPress={onDelete} accessibilityRole="image" accessibilityLabel={`${label}, ${date}`} accessibilityHint={deleteHint}>
      <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[st.label, accent && { backgroundColor: colors.accent }]}>
        <Text style={[st.labelText, accent && { color: colors.accentInk }]}>{label}</Text>
      </View>
      <View style={st.cap}>
        <Text style={st.capDate}>{date}</Text>
        {!!sub && <Text style={st.capText}>{sub}</Text>}
      </View>
    </Pressable>
  );
}

export function PhotoCompare() {
  const { t } = useTranslation();
  const loc = deviceLocale();
  const { weightUnit } = useUnits();
  const all = usePhotos(s => s.photos);
  const remove = usePhotos(s => s.remove);
  const bodyWeight = useApp(s => s.bodyWeight);
  const [pose, setPose] = useState<Pose>('front');
  const [beforeId, setBeforeId] = useState<string | null>(null);

  const photos = all.filter(p => p.pose === pose);
  const now = photos[photos.length - 1];
  const earlier = photos.slice(0, -1);
  const before = earlier.find(p => p.id === beforeId) ?? earlier[0];
  const takenToday = now?.date === dayKey();

  /** Your weight on that day, or the last one before it. */
  const weightOn = (date: string) => {
    let w: number | undefined;
    for (const b of bodyWeight) if (b.date <= date) w = b.kg;
    return w;
  };
  const caption = (p: Photo, base?: Photo) => {
    const w = weightOn(p.date);
    const b = base && weightOn(base.date);
    const parts = [w ? `${kgTo(w, weightUnit)} ${weightUnit}` : ''];
    if (w && b && Math.abs(w - b) >= 0.05) {
      const d = kgTo(w, weightUnit) - kgTo(b, weightUnit);
      parts.push(`${d > 0 ? '+' : '−'}${Math.abs(Math.round(d * 10) / 10)} ${weightUnit}`);
    }
    return parts.filter(Boolean).join(' · ');
  };
  const askDelete = async (p: Photo) => {
    if (await confirm(t('photos.deleteAsk', { date: shortDate(keyToMs(p.date), loc) }), t('challenges.delete'), t('common.cancel'))) remove(p.id);
  };

  return (
    <Card>
      <CardTitle icon="camera">{t('photos.title')}</CardTitle>
      {photos.length === 0 ? (
        <Empty>{t('photos.none')}</Empty>
      ) : (
        <View style={st.pair}>
          {before ? (
            <Shot p={before} label={t('photos.before')} sub={caption(before)} date={shortDate(keyToMs(before.date), loc)} onDelete={() => askDelete(before)} deleteHint={t('challenges.delete')} />
          ) : (
            <View style={[st.photo, st.blank]} />
          )}
          <Shot p={now} label={t('photos.now')} sub={caption(now, before)} accent date={shortDate(keyToMs(now.date), loc)} onDelete={() => askDelete(now)} deleteHint={t('challenges.delete')} />
        </View>
      )}
      {photos.length === 1 && <Empty>{t('photos.onlyOne')}</Empty>}
      <View style={st.chips}>
        {POSES.map(p => (
          <Pressable
            key={p}
            accessibilityRole="radio"
            accessibilityState={{ selected: pose === p }}
            onPress={() => {
              setPose(p);
              setBeforeId(null);
            }}
            style={[st.chip, pose === p && st.chipOn]}>
            <Text style={[st.chipText, pose === p && { color: colors.accentInk }]}>{t(`photos.pose.${p}`)}</Text>
          </Pressable>
        ))}
      </View>
      {earlier.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips}>
          <Text style={[st.capText, { alignSelf: 'center', color: colors.text2 }]}>{t('photos.beforePhoto')}</Text>
          {earlier.map(p => (
            <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ selected: before?.id === p.id }} onPress={() => setBeforeId(p.id)} style={[st.chip, before?.id === p.id && st.chipOn]}>
              <Text style={[st.chipText, before?.id === p.id && { color: colors.accentInk }]}>{shortDate(keyToMs(p.date), loc)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <Button icon="camera" title={takenToday ? t('photos.retake') : t('photos.take')} onPress={() => router.push({ pathname: '/photo', params: { pose } })} style={{ marginTop: space.sm }} />
      <View style={st.private}>
        <Icon name="lock" size={14} color={colors.text2} />
        <Text style={st.privateText}>{t('photos.private')}</Text>
      </View>
    </Card>
  );
}

const st = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.sm },
  photo: { flex: 1, aspectRatio: 3 / 4, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface2 },
  blank: { opacity: 0.4 },
  label: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  labelText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  cap: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.sm, backgroundColor: 'rgba(0,0,0,0.55)' },
  capDate: { color: '#fff', fontSize: font.small, fontWeight: '800' },
  capText: { color: '#fff', fontSize: font.small - 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  chip: { minHeight: 36, paddingHorizontal: space.md, borderRadius: 999, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontWeight: '700', fontSize: font.small },
  private: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.sm },
  privateText: { color: colors.text2, fontSize: font.small - 1, flex: 1 },
});
