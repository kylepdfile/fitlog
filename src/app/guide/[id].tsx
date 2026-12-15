// HOW TO DO IT: one exercise's guide screen (the content is in components/GuideBody).
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { GuideBody } from '@/components/GuideBody';
import { Screen } from '@/components/ui';
import { hasGuide } from '@/guides';
import { useExName } from '@/lib/names';
import { findExercise, useApp } from '@/store/useApp';

export default function GuidePage() {
  const { t } = useTranslation();
  const exName = useExName();
  const custom = useApp(s => s.customExercises);
  const { id } = useLocalSearchParams<{ id: string }>();
  const exId = String(id);
  return (
    <Screen title={hasGuide(exId) ? exName(findExercise(exId, custom)) : t('guide.howTo')} back gym>
      <GuideBody exerciseId={exId} onOpen={other => router.push({ pathname: '/guide/[id]', params: { id: other } })} />
    </Screen>
  );
}
