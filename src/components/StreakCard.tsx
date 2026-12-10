// Your streak on the Today page, and the badge tiles used on the Badges and Progress pages.
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BADGES, isEarned, useBadgeStats, type Badge, type BadgeStats } from '@/badges/badges';
import { Card, Txt } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useUnits } from '@/lib/names';
import { fmtInt, kgTo } from '@/lib/util';
import { useNow } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';

/** A cheer that grows with the streak. */
function cheerKey(days: number) {
  if (days === 0) return 'start';
  if (days < 3) return 'nice';
  if (days < 7) return 'fire';
  if (days < 14) return 'week';
  if (days < 30) return 'unstoppable';
  return 'legend';
}

export function StreakCard() {
  const { t } = useTranslation();
  const now = useNow(true, 60_000);
  const s = useBadgeStats(now);
  const earned = BADGES.filter(b => isEarned(b, s)).length;
  const loc = deviceLocale();

  return (
    <Card>
      <View style={st.top}>
        <Text style={[st.flame, s.dayStreak === 0 && { opacity: 0.35 }]}>🔥</Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={st.big}>
            {t('streak.days', { count: s.dayStreak, n: fmtInt(s.dayStreak, loc) })}
          </Text>
          <Text style={st.cheer}>{t(`streak.cheer.${cheerKey(s.dayStreak)}`)}</Text>
        </View>
        {s.weekStreak > 0 && (
          <View style={st.weekPill} accessibilityLabel={t('streak.weeksLabel', { count: s.weekStreak })}>
            <Text style={st.weekText}>💪 {t('streak.weeks', { count: s.weekStreak })}</Text>
          </View>
        )}
      </View>
      <Txt muted small style={{ marginTop: space.sm }}>
        {s.todayDone ? t('streak.todayDone') : s.dayStreak > 0 ? t('streak.keepItGoing') : t('streak.howTo')}
      </Txt>
      <Pressable accessibilityRole="button" onPress={() => router.push('/badges')} style={st.badgeRow}>
        <Text style={st.badgeEmojis} numberOfLines={1}>
          🏅{' '}
          {BADGES.filter(b => isEarned(b, s))
            .slice(-5)
            .map(b => b.emoji)
            .join(' ')}
        </Text>
        <Text style={st.badgeCount}>{t('badges.count', { n: earned, total: BADGES.length })} ›</Text>
      </Pressable>
    </Card>
  );
}

/** One badge: bright when earned, faded with progress when not yet. */
export function BadgeTile({ badge, stats }: { badge: Badge; stats: BadgeStats }) {
  const { t } = useTranslation();
  const { weightUnit } = useUnits();
  const loc = deviceLocale();
  const done = isEarned(badge, stats);
  const val = Math.min(badge.value(stats), badge.goal);
  const num = (n: number) => (badge.kg ? `${fmtInt(kgTo(n, weightUnit), loc)} ${weightUnit}` : fmtInt(n, loc));
  const how = t(`badges.list.${badge.id}.how`, { goal: num(badge.goal) });
  return (
    <View style={[st.tile, done && st.tileDone]} accessibilityLabel={`${t(`badges.list.${badge.id}.name`)}. ${how}. ${done ? t('badges.earned') : ''}`}>
      <Text style={[st.tileEmoji, !done && { opacity: 0.3 }]}>{badge.emoji}</Text>
      <Text style={[st.tileName, !done && { color: colors.text2 }]} numberOfLines={2}>
        {t(`badges.list.${badge.id}.name`)}
      </Text>
      <Text style={st.tileHow} numberOfLines={3}>
        {how}
      </Text>
      {done ? (
        <Text style={st.tileDoneText}>✓ {t('badges.earned')}</Text>
      ) : badge.goal > 1 ? (
        <>
          <View style={st.track}>
            <View style={[st.fill, { width: `${Math.round((val / badge.goal) * 100)}%` }]} />
          </View>
          <Text style={st.tileProgress}>
            {num(val)} / {num(badge.goal)}
          </Text>
        </>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flame: { fontSize: 40 },
  big: { color: colors.text, fontSize: 24, fontWeight: '800' },
  cheer: { color: colors.accent, fontSize: font.body, fontWeight: '700', marginTop: 2 },
  weekPill: { backgroundColor: colors.surface2, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
  weekText: { color: colors.text, fontSize: font.small, fontWeight: '700' },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    marginTop: space.md,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    minHeight: 44,
  },
  badgeEmojis: { flex: 1, fontSize: 20 },
  badgeCount: { color: colors.text2, fontSize: font.small, fontWeight: '700' },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.surface2,
    borderRadius: radius.lg,
    padding: space.md,
    borderWidth: 1,
    borderColor: colors.surface2,
  },
  tileDone: { borderColor: 'rgba(255,122,61,0.5)' },
  tileEmoji: { fontSize: 34, marginBottom: space.xs },
  tileName: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  tileHow: { color: colors.text2, fontSize: font.small - 1, marginTop: 2 },
  tileDoneText: { color: colors.accent, fontSize: font.small, fontWeight: '700', marginTop: space.sm },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.line, marginTop: space.sm, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent },
  tileProgress: { color: colors.text2, fontSize: font.small - 1, marginTop: 4, fontVariant: ['tabular-nums'] },
});
