// REMINDERS: pick a coach personality and choose which nudges you get (water, meals, workout, steps).
import { useTranslation } from 'react-i18next';
import { Linking, Platform, View } from 'react-native';

import { DayChip, TimeButton, Toggle } from '@/components/ReminderControls';
import { Button, Card, CardTitle, Field, Grow, Row, Screen, Segmented, toast, Txt } from '@/components/ui';
import { askNotificationPermission, askOnTimePermission, sendTestReminder } from '@/reminders/schedule';
import { anyReminderOn, COACHES, editReminders, MEALS, useReminders, type Coach, type Reminders } from '@/reminders/useReminders';
import { colors, space } from '@/theme';

/** Monday first. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const phone = Platform.OS !== 'web';

/** Switches a reminder on or off; turning one on asks the phone to allow notifications. */
function setOn(fn: (r: Reminders, on: boolean) => void) {
  return (on: boolean) => {
    editReminders(r => fn(r, on));
    if (on && phone) void askNotificationPermission();
  };
}

export default function RemindersScreen() {
  const { t } = useTranslation();
  const r = useReminders();

  return (
    <Screen title={t('reminders.title')} back>
      {!phone && (
        <Card>
          <Txt muted>{t('reminders.phoneOnly')}</Txt>
        </Card>
      )}

      {phone && r.blocked && anyReminderOn(r) && (
        <Card style={{ borderColor: colors.critical }}>
          <Txt small style={{ color: colors.critical, marginBottom: space.md }}>
            {t('reminders.blocked')}
          </Txt>
          <Row>
            <Button small icon="settings" title={t('reminders.openSettings')} onPress={() => void Linking.openSettings()} />
          </Row>
        </Card>
      )}

      {phone && !r.blocked && !r.onTime && anyReminderOn(r) && (
        <Card>
          <Txt small style={{ marginBottom: space.md }}>
            {t('reminders.late')}
          </Txt>
          <Row>
            <Button small icon="timer" title={t('reminders.allowOnTime')} onPress={() => void askOnTimePermission()} />
          </Row>
        </Card>
      )}

      <Card>
        <CardTitle icon="bell">{t('reminders.coachTitle')}</CardTitle>
        <Txt muted small style={{ marginBottom: space.md }}>
          {t('reminders.coachHint')}
        </Txt>
        <Segmented<Coach>
          value={r.coach}
          onChange={v => editReminders(x => void (x.coach = v))}
          options={COACHES.map(c => ({ value: c, label: t(`reminders.coaches.${c}`) }))}
        />
        <Txt style={{ fontStyle: 'italic', marginBottom: phone ? space.md : 0 }}>{t(`reminders.coachSample.${r.coach}`)}</Txt>
        {phone && (
          <Row>
            <Button
              small
              variant="ghost"
              icon="bell"
              title={t('reminders.test')}
              onPress={async () => toast(t((await sendTestReminder(r.coach)) ? 'reminders.testSent' : 'reminders.notAllowed'))}
            />
          </Row>
        )}
      </Card>

      <Card>
        <CardTitle icon="water" right={<Toggle label={t('reminders.water')} value={r.water.on} onChange={setOn((x, on) => void (x.water.on = on))} />}>
          {t('reminders.water')}
        </CardTitle>
        {r.water.on && (
          <>
            <Row gap={space.md}>
              <Field label={t('reminders.from')}>
                <TimeButton
                  label={t('reminders.from')}
                  value={r.water.from}
                  onChange={v => editReminders(x => {
                    x.water.from = v;
                    if (x.water.to < v) x.water.to = v;
                  })}
                />
              </Field>
              <Field label={t('reminders.until')}>
                <TimeButton
                  label={t('reminders.until')}
                  value={r.water.to}
                  onChange={v => editReminders(x => {
                    x.water.to = v;
                    if (x.water.from > v) x.water.from = v;
                  })}
                />
              </Field>
            </Row>
            <Txt muted small style={{ marginBottom: space.xs }}>
              {t('reminders.every')}
            </Txt>
            <Segmented<string>
              value={String(r.water.everyHours)}
              onChange={v => editReminders(x => void (x.water.everyHours = Number(v)))}
              options={[1, 2, 3].map(h => ({ value: String(h), label: t('reminders.hours', { count: h }) }))}
            />
          </>
        )}
        <Txt muted small>{t('reminders.waterHint')}</Txt>
      </Card>

      <Card>
        <CardTitle icon="food">{t('reminders.meals')}</CardTitle>
        {MEALS.map(m => (
          <Row key={m} gap={space.md} style={{ marginBottom: space.md }}>
            <Grow>
              <Txt bold={r.meals[m].on} muted={!r.meals[m].on}>
                {t(`today.meals.${m}`)}
              </Txt>
            </Grow>
            {r.meals[m].on && <TimeButton label={t(`today.meals.${m}`)} value={r.meals[m].at} onChange={v => editReminders(x => void (x.meals[m].at = v))} />}
            <Toggle label={t(`today.meals.${m}`)} value={r.meals[m].on} onChange={setOn((x, on) => void (x.meals[m].on = on))} />
          </Row>
        ))}
        <Txt muted small>{t('reminders.mealsHint')}</Txt>
      </Card>

      <Card>
        <CardTitle icon="workout" right={<Toggle label={t('reminders.workout')} value={r.workout.on} onChange={setOn((x, on) => void (x.workout.on = on))} />}>
          {t('reminders.workout')}
        </CardTitle>
        {r.workout.on && (
          <>
            <Txt muted small style={{ marginBottom: space.xs }}>
              {t('reminders.days')}
            </Txt>
            <View style={{ flexDirection: 'row', gap: space.xs, marginBottom: space.md }}>
              {WEEK.map(d => (
                <DayChip
                  key={d}
                  label={t('reminders.dayShort', { returnObjects: true })[d]}
                  on={r.workout.days.includes(d)}
                  onPress={() => editReminders(x => {
                    x.workout.days = x.workout.days.includes(d) ? x.workout.days.filter(y => y !== d) : [...x.workout.days, d];
                  })}
                />
              ))}
            </View>
            <Field label={t('reminders.time')}>
              <Row>
                <TimeButton label={t('reminders.workout')} value={r.workout.at} onChange={v => editReminders(x => void (x.workout.at = v))} />
              </Row>
            </Field>
          </>
        )}
        <Txt muted small>{t('reminders.workoutHint')}</Txt>
      </Card>

      <Card>
        <CardTitle icon="steps" right={<Toggle label={t('reminders.steps')} value={r.steps.on} onChange={setOn((x, on) => void (x.steps.on = on))} />}>
          {t('reminders.steps')}
        </CardTitle>
        {r.steps.on && (
          <Field label={t('reminders.time')}>
            <Row>
              <TimeButton label={t('reminders.steps')} value={r.steps.at} onChange={v => editReminders(x => void (x.steps.at = v))} />
            </Row>
          </Field>
        )}
        <Txt muted small>{t('reminders.stepsHint')}</Txt>
      </Card>
    </Screen>
  );
}
