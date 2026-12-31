// The Home screen widgets card on the Settings page.
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, Card, CardTitle, Row, Txt } from '@/components/ui';
import { space } from '@/theme';
import { canHaveWidgets, useWidgetsOnHome } from '@/widgets/homeScreen';
import { WIDGET_NAMES } from '@/widgets/Widgets';

export function WidgetsSettings() {
  const { t } = useTranslation();
  const { on } = useWidgetsOnHome();
  if (!canHaveWidgets) return null;
  const count = on ? WIDGET_NAMES.filter(name => on[name]).length : null;
  return (
    <Card>
      <CardTitle icon="widgets">{t('homeWidgets.title')}</CardTitle>
      <Txt muted small style={{ marginBottom: space.md }}>
        {count === null ? ' ' : count ? t('homeWidgets.some', { count, all: WIDGET_NAMES.length }) : t('homeWidgets.none')}
      </Txt>
      <Row>
        <Button small icon="widgets" title={t('homeWidgets.choose')} onPress={() => router.push('/widgets')} />
      </Row>
    </Card>
  );
}
