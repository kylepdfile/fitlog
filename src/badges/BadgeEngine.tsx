// Watches for newly earned badges and celebrates them with a pop-up.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { BadgeIcon } from '@/components/StreakCard';
import { Button } from '@/components/ui';
import { colors, font, radius, space } from '@/theme';

import { BADGES, badgeById, isEarned, useBadgeStats } from './badges';

/** Badges this phone has already celebrated. null = never checked yet. */
const useSeenBadges = create<{ seen: string[] | null }>()(
  persist(() => ({ seen: null as string[] | null }), { name: 'fitlog-badges-seen', storage: createJSONStorage(() => AsyncStorage) }),
);

function useHydrated() {
  const [ready, setReady] = useState(() => useSeenBadges.persist.hasHydrated());
  useEffect(() => useSeenBadges.persist.onFinishHydration(() => setReady(true)), []);
  return ready;
}

export function BadgeEngine() {
  const stats = useBadgeStats();
  const ready = useHydrated();
  const [fresh, setFresh] = useState<string[]>([]);
  const earned = BADGES.filter(b => isEarned(b, stats)).map(b => b.id);
  const key = earned.join(',');

  useEffect(() => {
    if (!ready) return;
    const { seen } = useSeenBadges.getState();
    const list = key ? key.split(',') : [];
    // The first time this runs on a phone, don't celebrate badges that were earned before badges existed.
    if (seen === null) {
      useSeenBadges.setState({ seen: list });
      return;
    }
    const added = list.filter(id => !seen.includes(id));
    if (!added.length) return;
    useSeenBadges.setState({ seen: [...seen, ...added] });
    // Wait a moment so the "workout saved" message can be read first.
    // (Not cancelled on purpose: these badges are already marked as seen, so they must still be shown.)
    setTimeout(() => setFresh(f => [...f, ...added]), 1200);
  }, [key, ready]);

  if (!fresh.length) return null;
  return <Celebration ids={fresh} onClose={() => setFresh([])} />;
}

function Celebration({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { t } = useTranslation();
  const [pop] = useState(() => new Animated.Value(0));
  const [wiggle] = useState(() => new Animated.Value(0));
  const badges = ids.map(badgeById).filter(b => !!b);
  const one = badges.length === 1 ? badges[0] : null;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(wiggle, { toValue: 1, duration: 120, easing: Easing.linear, useNativeDriver: true }),
          Animated.timing(wiggle, { toValue: -1, duration: 240, easing: Easing.linear, useNativeDriver: true }),
          Animated.timing(wiggle, { toValue: 0, duration: 120, easing: Easing.linear, useNativeDriver: true }),
          Animated.delay(900),
        ]),
      ),
    ]).start();
  }, [pop, wiggle]);

  const rotate = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] });

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={st.backdrop} onPress={onClose} accessibilityLabel={t('badges.close')}>
        <Pressable style={st.card} onPress={() => {}}>
          <Text style={st.confetti} accessibilityElementsHidden importantForAccessibility="no">
            🎉 ✨ 🎊 ✨ 🎉
          </Text>
          <Animated.View style={{ transform: [{ scale: pop }, { rotate }] }}>
            <View style={st.icons}>
              {(one ? [one] : badges.slice(0, SHOW)).map(b => (
                <BadgeIcon key={b.id} badge={b} size={one ? 96 : 52} />
              ))}
            </View>
          </Animated.View>
          <Text style={st.kicker}>{t('badges.newBadge', { count: badges.length })}</Text>
          {one ? (
            <>
              <Text style={st.name}>{t(`badges.list.${one.id}.name`)}</Text>
              <Text style={st.how}>{t(`badges.list.${one.id}.done`)}</Text>
            </>
          ) : (
            <View style={{ alignSelf: 'stretch', marginBottom: space.md }}>
              {badges.slice(0, SHOW).map(b => (
                <Text key={b.id} style={st.listItem}>
                  {t(`badges.list.${b.id}.name`)}
                </Text>
              ))}
              {badges.length > SHOW && <Text style={st.more}>{t('badges.andMore', { count: badges.length - SHOW })}</Text>}
            </View>
          )}
          <Button title={t('badges.awesome')} onPress={onClose} style={{ alignSelf: 'stretch' }} />
          <Button
            variant="ghost"
            title={t('badges.seeAll')}
            onPress={() => {
              onClose();
              router.navigate('/challenges?seg=badges');
            }}
            style={{ alignSelf: 'stretch', marginTop: space.sm }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** With many new badges at once (e.g. after signing in on a new phone), list only the first few. */
const SHOW = 4;

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.xl,
    alignItems: 'center',
  },
  confetti: { fontSize: 22, marginBottom: space.sm, letterSpacing: 4 },
  icons: { flexDirection: 'row', justifyContent: 'center', gap: space.sm, marginVertical: space.md },
  kicker: { color: colors.accent, fontSize: font.small, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase', marginTop: space.sm },
  name: { color: colors.text, fontSize: 24, fontWeight: '800', textAlign: 'center', marginTop: space.xs },
  how: { color: colors.text2, fontSize: font.body, textAlign: 'center', marginTop: space.sm, marginBottom: space.lg },
  more: { color: colors.text2, fontSize: font.body, textAlign: 'center', paddingTop: space.xs },
  listItem: { color: colors.text, fontSize: font.title, fontWeight: '700', paddingVertical: space.xs, textAlign: 'center' },
});
