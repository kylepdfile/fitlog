// CHALLENGES: challenges you set yourself, record goals and your records, and your badges.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BadgesBody } from '@/components/BadgesBody';
import { ChallengesPane } from '@/components/challenges/ChallengesPane';
import { RecordsPane } from '@/components/challenges/RecordsPane';
import { Screen, Segmented } from '@/components/ui';
import { space } from '@/theme';

type Seg = 'challenges' | 'records' | 'badges';
const SEGS: Seg[] = ['challenges', 'records', 'badges'];

export default function Challenges() {
  const { t } = useTranslation();
  const { seg: asked } = useLocalSearchParams<{ seg?: string }>();
  const [seg, setSeg] = useState<Seg>('challenges');
  // Opening the tab from a badge (on Today or the "new badge" pop-up) shows the badges.
  const [lastAsked, setLastAsked] = useState<string | undefined>(undefined);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (asked && SEGS.includes(asked as Seg)) setSeg(asked as Seg);
  }

  return (
    <Screen title={t('tabs.challenges')}>
      <Segmented value={seg} onChange={setSeg} options={SEGS.map(s => ({ value: s, label: t(`challenges.seg.${s}`) }))} style={{ marginBottom: space.md }} />
      {seg === 'challenges' ? <ChallengesPane /> : seg === 'records' ? <RecordsPane /> : <BadgesBody />}
    </Screen>
  );
}
