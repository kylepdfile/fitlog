// Today's steps. On Android the phone can count them automatically (Health Connect);
// otherwise (web, or automatic steps off) they are typed in by hand.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform } from 'react-native';

import { Big, Button, Card, CardTitle, Grow, IconButton, Meter, NumberInput, Row, toast, Txt } from '@/components/ui';
import { HEALTH_CONNECT_STORE_URL, openHealthConnect, stepsSupport, type StepsSupport } from '@/health/steps';
import { disableAutoSteps, enableAutoSteps, refreshSteps, useAutoSteps } from '@/health/useAutoSteps';
import i18n, { deviceLocale } from '@/i18n';
import { fmtInt } from '@/lib/util';
import { dayLog, useApp } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';
import { colors, space } from '@/theme';

export function StepsCard() {
  const { t } = useTranslation();
  const days = useApp(s => s.days);
  const goal = useApp(s => s.settings.stepGoal);
  const auto = useAutoSteps();
  const support = useStepsSupport();
  const steps = dayLog(days).steps;
  const loc = deviceLocale();
  const on = auto.enabled && support === 'ready';

  return (
    <Card style={{ flex: 1, minWidth: 260 }}>
      <CardTitle
        icon="steps"
        right={on ? <IconButton icon="refresh" size={20} color={colors.text2} label={t('steps.refresh')} onPress={() => void refreshSteps()} /> : undefined}
      >
        {t('today.steps')}
      </CardTitle>
      <Big value={fmtInt(steps, loc)} of={t('today.stepsOf', { goal: fmtInt(goal, loc) })} />
      <Meter value={steps} goal={goal} />
      {on ? <AutoStatus /> : <ManualSteps support={support} />}
    </Card>
  );
}

/** Shown while the phone counts steps. */
function AutoStatus() {
  const { t } = useTranslation();
  const { lastRead, busy, lostPermission, bestDay } = useAutoSteps();
  const now = useNow(true, 30_000);

  if (lostPermission) {
    return (
      <>
        <Txt small style={{ color: colors.critical, marginBottom: space.sm }}>{t('steps.lostPermission')}</Txt>
        <Button small icon="steps" title={t('steps.allowAgain')} onPress={() => void turnOn()} />
      </>
    );
  }
  return (
    <>
      <Txt muted small>
        {busy && !lastRead ? t('steps.reading') : t('steps.fromPhone', { when: ago(lastRead, now) })}
      </Txt>
      {lastRead !== null && bestDay === 0 && (
        <>
          <Txt muted small style={{ marginTop: space.sm }}>{t('steps.noData')}</Txt>
          <Button small variant="ghost" icon="heart" title={t('steps.openHealthConnect')} onPress={openHealthConnect} style={{ marginTop: space.sm }} />
        </>
      )}
    </>
  );
}

/** Typing steps in by hand, plus the button to turn on automatic counting where possible. */
function ManualSteps({ support }: { support: StepsSupport | null }) {
  const { t } = useTranslation();
  const setSteps = useApp(s => s.setSteps);
  const [val, setVal] = useState<number | undefined>(undefined);
  const save = () => {
    if (val === undefined) return;
    setSteps(val);
    setVal(undefined);
    toast(t('today.stepsSaved'));
  };
  const canAuto = support === 'ready' || support === 'needsInstall' || support === 'needsUpdate';

  return (
    <>
      {canAuto && (
        <>
          <Button icon="steps" title={t('steps.turnOn')} onPress={() => void turnOn(support)} style={{ marginBottom: space.xs }} />
          <Txt muted small style={{ marginBottom: space.md }}>{t('steps.turnOnHint')}</Txt>
        </>
      )}
      <Row>
        <Grow>
          <NumberInput value={val} onChange={setVal} placeholder={t('today.stepsPlaceholder')} accessibilityLabel={t('today.stepsPlaceholder')} onSubmitEditing={save} returnKeyType="done" />
        </Grow>
        <Button small title={t('common.save')} onPress={save} />
      </Row>
      {support === 'unsupported' && (
        <Txt muted small style={{ marginTop: space.sm }}>
          {Platform.OS === 'ios' ? t('steps.iosSoon') : t('steps.phoneOnly')}
        </Txt>
      )}
    </>
  );
}

// Helpers outside components use i18n.t (passing the typed `t` around is too deep for TypeScript).
const tr = i18n.t.bind(i18n);

async function turnOn(support: StepsSupport | null = 'ready') {
  if (support === 'needsInstall' || support === 'needsUpdate') {
    toast(support === 'needsUpdate' ? tr('steps.needsUpdate') : tr('steps.needsInstall'));
    void Linking.openURL(HEALTH_CONNECT_STORE_URL).catch(() => {});
    return;
  }
  try {
    const ok = await enableAutoSteps();
    toast(ok ? tr('steps.turnedOn') : tr('steps.notAllowed'));
  } catch {
    toast(tr('steps.failed'));
  }
}

function ago(ms: number | null, now: number) {
  if (ms === null) return tr('steps.notYet');
  const min = Math.floor((now - ms) / 60_000);
  if (min < 1) return tr('steps.justNow');
  if (min < 60) return tr('steps.minAgo', { count: min });
  return tr('steps.hoursAgo', { count: Math.floor(min / 60) });
}

/** Whether this device can count steps automatically (checked once per screen). */
function useStepsSupport() {
  const [support, setSupport] = useState<StepsSupport | null>(null);
  useEffect(() => {
    let alive = true;
    void stepsSupport().then(s => alive && setSupport(s));
    return () => {
      alive = false;
    };
  }, []);
  return support;
}

/** Settings card (Android only): turn automatic steps off, or manage Health Connect. */
export function StepsSettings() {
  const { t } = useTranslation();
  const enabled = useAutoSteps(s => s.enabled);
  const support = useStepsSupport();
  if (Platform.OS !== 'android' || support === null || support === 'unsupported') return null;

  return (
    <Card>
      <CardTitle icon="steps">{t('steps.settingsTitle')}</CardTitle>
      <Txt muted small style={{ marginBottom: space.md }}>
        {enabled ? t('steps.settingsOn') : t('steps.settingsOff')}
      </Txt>
      <Row wrap>
        {enabled ? (
          <Button small variant="ghost" title={t('steps.turnOff')} onPress={() => { disableAutoSteps(); toast(t('steps.turnedOff')); }} />
        ) : (
          <Button small icon="steps" title={t('steps.turnOn')} onPress={() => void turnOn(support)} />
        )}
        {support === 'ready' && <Button small variant="ghost" icon="heart" title={t('steps.openHealthConnect')} onPress={openHealthConnect} />}
      </Row>
    </Card>
  );
}
