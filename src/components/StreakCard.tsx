// Your streak on the Today page, and the badge icons and tiles used on the Challenges tab.
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BADGES, isEarned, useBadgeStats, type Badge, type BadgeStats } from '@/badges/badges';
import { Icon } from '@/components/Icon';
import { Card, Txt } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useUnits } from '@/lib/names';
import { fmtInt, kgTo } from '@/lib/util';
import { useNow } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';

/** A badge's round icon: orange when earned, grey with a lock when not yet. */
export function BadgeIcon({ badge, done = true, size = 44 }: { badge: Badge; done?: boolean; size?: number }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? colors.accent : colors.line }}
      accessibilityElementsHidden
      importantForAccessibility="no">
      <Icon name={done ? badge.icon : 'lock'} size={Math.round(size * 0.55)} color={done ? colors.accentInk : colors.text2} />
    </View>
  );
}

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
        <View style={[st.flame, s.dayStreak === 0 && { opacity: 0.35 }]}>
          <Icon name="fire" size={30} color={colors.accent} />
        </View>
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
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/challenges?seg=badges')} style={st.badgeRow}>
        <View style={st.badgeIcons}>
          {BADGES.filter(b => isEarned(b, s))
            .slice(-5)
            .map(b => (
              <BadgeIcon key={b.id} badge={b} size={30} />
            ))}
        </View>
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
      <View style={{ marginBottom: space.sm }}>
        <BadgeIcon badge={badge} done={done} />
      </View>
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
  flame: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,122,61,0.15)', alignItems: 'center', justifyContent: 'center' },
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
  badgeIcons: { flex: 1, flexDirection: 'row', gap: 6 },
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
  tileName: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  tileHow: { color: colors.text2, fontSize: font.small - 1, marginTop: 2 },
  tileDoneText: { color: colors.accent, fontSize: font.small, fontWeight: '700', marginTop: space.sm },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.line, marginTop: space.sm, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent },
  tileProgress: { color: colors.text2, fontSize: font.small - 1, marginTop: 4, fontVariant: ['tabular-nums'] },
});
