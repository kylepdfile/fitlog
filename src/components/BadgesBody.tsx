// Your streaks, the badges you've earned, and the ones still to get (on the Challenges tab).
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BADGES, isEarned, useBadgeStats } from '@/badges/badges';
import { Icon, type IconName } from '@/components/Icon';
import { BadgeTile } from '@/components/StreakCard';
import { Card, CardTitle, Txt } from '@/components/ui';
import { useNow } from '@/timers/useTimers';
import { colors, font, radius, space } from '@/theme';

function Stat({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <View style={st.stat}>
      <View style={st.statTop}>
        <Icon name={icon} size={20} color={colors.accent} />
        <Text style={st.statValue}>{value}</Text>
      </View>
      <Text style={st.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

export function BadgesBody() {
  const { t } = useTranslation();
  const now = useNow(true, 60_000);
  const s = useBadgeStats(now);
  const earned = BADGES.filter(b => isEarned(b, s));
  const todo = BADGES.filter(b => !isEarned(b, s));

  return (
    <>
      <Card>
        <CardTitle icon="fire">{t('badges.streaks')}</CardTitle>
        <View style={st.stats}>
          <Stat icon="fire" value={String(s.dayStreak)} label={t('badges.dayStreak')} />
          <Stat icon="star" value={String(s.bestDayStreak)} label={t('badges.bestDayStreak')} />
          <Stat icon="workout" value={String(s.weekStreak)} label={t('badges.weekStreak')} />
          <Stat icon="trophy" value={String(s.bestWeekStreak)} label={t('badges.bestWeekStreak')} />
        </View>
        <Txt muted small style={{ marginTop: space.md }}>
          {t('badges.streakHint')}
        </Txt>
      </Card>

      <Card>
        <CardTitle icon="trophy">{t('badges.earnedTitle', { n: earned.length, total: BADGES.length })}</CardTitle>
        {earned.length === 0 ? (
          <Txt muted>{t('badges.noneYet')}</Txt>
        ) : (
          <View style={st.grid}>
            {earned.map(b => (
              <BadgeTile key={b.id} badge={b} stats={s} />
            ))}
          </View>
        )}
      </Card>

      {todo.length > 0 && (
        <Card>
          <CardTitle icon="lock">{t('badges.toGet')}</CardTitle>
          <View style={st.grid}>
            {todo.map(b => (
              <BadgeTile key={b.id} badge={b} stats={s} />
            ))}
          </View>
        </Card>
      )}
    </>
  );
}

const st = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  stat: { flexBasis: '47%', flexGrow: 1, backgroundColor: colors.surface2, borderRadius: radius.lg, padding: space.md },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  statValue: { color: colors.text, fontSize: 22, fontWeight: '800' },
  statLabel: { color: colors.text2, fontSize: font.small, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
