// TIMER: rest timer presets and an interval (HIIT) timer. Opened from the Timer button on the Workout tab.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field, NumberInput, Row, Screen, Segmented, Txt } from '@/components/ui';
import { clock } from '@/lib/util';
import { useApp } from '@/store/useApp';
import { intervalLeft, useNow, useTimers } from '@/timers/useTimers';
import { colors, font, space } from '@/theme';

function RestTab() {
  const { t } = useTranslation();
  const restSeconds = useApp(s => s.settings.restSeconds);
  const rest = useTimers(s => s.rest);
  const startRest = useTimers(s => s.startRest);
  const stopRest = useTimers(s => s.stopRest);
  const now = useNow(rest.endAt > 0);
  const left = rest.endAt ? (rest.endAt - now) / 1000 : restSeconds;
  return (
    <Card>
      <View style={st.face}>
        <Text style={[st.phase, { color: colors.series }]}>{t('timer.restLabel')}</Text>
        <Text style={st.count} accessibilityRole="timer">
          {rest.endAt && left <= 0 ? t('timer.go') : clock(left)}
        </Text>
      </View>
      <Row wrap style={{ justifyContent: 'center', marginBottom: space.md }}>
        {[30, 60, 90, 120, 180].map(n => (
          <Button key={n} variant="ghost" title={clock(n)} onPress={() => startRest(n)} />
        ))}
      </Row>
      <Button variant="danger" title={t('common.stop')} onPress={stopRest} />
      <Txt muted small style={{ marginTop: space.md }}>
        {t('timer.restTip', { sec: restSeconds })}
      </Txt>
    </Card>
  );
}

function IntervalTab() {
  const { t } = useTranslation();
  const cfg = useApp(s => s.settings.interval);
  const setSetting = useApp(s => s.setSetting);
  const iv = useTimers(s => s.interval);
  const start = useTimers(s => s.startInterval);
  const togglePause = useTimers(s => s.togglePause);
  const stop = useTimers(s => s.stopInterval);
  useNow(iv.running && !iv.paused, 200);
  const [work, setWork] = useState<number | undefined>(cfg.work);
  const [rest, setRest] = useState<number | undefined>(cfg.rest);
  const [rounds, setRounds] = useState<number | undefined>(cfg.rounds);

  const phase = iv.running ? iv.phases[iv.index] : null;
  const phaseText = !phase ? (iv.finished ? t('timer.finished') : t('timer.ready')) : iv.paused ? t('timer.paused') : phase.kind === 'work' ? t('timer.work') : phase.kind === 'rest' ? t('timer.restLabel') : t('timer.getReady');
  const phaseColor = phase?.kind === 'work' ? colors.accent : phase?.kind === 'rest' ? colors.series : colors.text2;

  const onStart = () => {
    const c = { work: Math.max(5, Math.round(work ?? 40)), rest: Math.max(0, Math.round(rest ?? 0)), rounds: Math.max(1, Math.round(rounds ?? 1)) };
    setSetting('interval', c);
    start(c);
  };

  return (
    <Card>
      <View style={st.face}>
        <Text style={[st.phase, { color: phaseColor }]}>{phaseText}</Text>
        <Text style={st.count} accessibilityRole="timer">
          {clock(iv.running ? intervalLeft(iv) : (work ?? cfg.work))}
        </Text>
        <Txt muted>{phase?.round ? t('timer.round', { n: phase.round, total: iv.rounds }) : iv.running ? t('timer.startingSoon') : t('timer.rounds', { n: rounds ?? cfg.rounds })}</Txt>
      </View>
      {iv.running ? (
        <Row>
          <Button variant="ghost" icon={iv.paused ? 'play' : 'pause'} title={iv.paused ? t('common.resume') : t('common.pause')} onPress={togglePause} style={{ flex: 1 }} />
          <Button variant="danger" icon="stop" title={t('common.stop')} onPress={stop} style={{ flex: 1 }} />
        </Row>
      ) : (
        <>
          <Row wrap gap={space.sm}>
            <Field label={t('timer.workSec')}>
              <NumberInput value={work} onChange={setWork} accessibilityLabel={t('timer.workSec')} />
            </Field>
            <Field label={t('timer.restSec')}>
              <NumberInput value={rest} onChange={setRest} accessibilityLabel={t('timer.restSec')} />
            </Field>
            <Field label={t('timer.roundsLabel')}>
              <NumberInput value={rounds} onChange={setRounds} accessibilityLabel={t('timer.roundsLabel')} />
            </Field>
          </Row>
          <Button icon="play" title={t('common.start')} onPress={onStart} />
        </>
      )}
    </Card>
  );
}

export default function Timer() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'rest' | 'interval'>('rest');
  return (
    <Screen title={t('tabs.timer')} back>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'rest', label: t('timer.rest') },
          { value: 'interval', label: t('timer.interval') },
        ]}
      />
      {tab === 'rest' ? <RestTab /> : <IntervalTab />}
    </Screen>
  );
}

const st = StyleSheet.create({
  face: { alignItems: 'center', paddingTop: space.lg, paddingBottom: space.md },
  phase: { fontSize: font.body, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' },
  count: { color: colors.text, fontSize: font.huge, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
