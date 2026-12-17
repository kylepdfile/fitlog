// CHALLENGES: challenges you set yourself, record goals and your records.
// (Badges and streaks are switched off for now; their code stays in src/badges and StreakCard.)
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ChallengesPane } from '@/components/challenges/ChallengesPane';
import { RecordsPane } from '@/components/challenges/RecordsPane';
import { Screen, Segmented } from '@/components/ui';
import { space } from '@/theme';

type Seg = 'challenges' | 'records';
const SEGS: Seg[] = ['challenges', 'records'];

export default function Challenges() {
  const { t } = useTranslation();
  const { seg: asked } = useLocalSearchParams<{ seg?: string }>();
  const [seg, setSeg] = useState<Seg>('challenges');
  // A link can open a chosen part, e.g. /challenges?seg=records.
  const [lastAsked, setLastAsked] = useState<string | undefined>(undefined);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (asked && SEGS.includes(asked as Seg)) setSeg(asked as Seg);
  }

  return (
    <Screen title={t('tabs.challenges')}>
      <Segmented value={seg} onChange={setSeg} options={SEGS.map(s => ({ value: s, label: t(`challenges.seg.${s}`) }))} style={{ marginBottom: space.md }} />
      {seg === 'challenges' ? <ChallengesPane /> : <RecordsPane />}
    </Screen>
  );
}
