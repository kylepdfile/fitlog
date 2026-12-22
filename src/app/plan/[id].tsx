// EDIT PLAN: rename the plan and its days, add or remove exercises, change sets × reps. Each workout
// says which days of the week it's on.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ExercisePicker } from '@/components/ExercisePicker';
import { Button, Card, confirm, Divider, Empty, Field, Grow, IconButton, Input, NumberInput, Row, Screen, Txt } from '@/components/ui';
import { useExName } from '@/lib/names';
import { uid } from '@/lib/util';
import { weekdayName } from '@/plan/workoutPlan';
import { findExercise, useApp } from '@/store/useApp';
import { colors, space } from '@/theme';

export default function EditPlan() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const exName = useExName();
  const plan = useApp(s => s.plans.find(p => p.id === id));
  const custom = useApp(s => s.customExercises);
  const update = useApp(s => s.updatePlan);
  const deletePlan = useApp(s => s.deletePlan);
  const [pickFor, setPickFor] = useState<number | null>(null);

  if (!plan) {
    return (
      <Screen title={t('plans.editTitle')} back>
        <Card>
          <Empty>{t('plans.planDeleted')}</Empty>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title={t('plans.editTitle')} back>
      <Card>
        <Field label={t('plans.planName')}>
          <Input value={plan.name} onChangeText={v => update(plan.id, p => void (p.name = v))} accessibilityLabel={t('plans.planName')} />
        </Field>
      </Card>
      {plan.days.map((d, di) => (
        <Card key={d.id}>
          <Row style={{ marginBottom: space.sm }}>
            <Grow>
              <Input value={d.name} onChangeText={v => update(plan.id, p => void (p.days[di].name = v))} accessibilityLabel={t('plans.dayNameLabel')} style={{ fontWeight: '700' }} />
            </Grow>
            <IconButton
              icon="delete"
              color={colors.text2}
              label={t('plans.deleteDay')}
              onPress={async () => {
                if (await confirm(t('plans.deleteDayConfirm', { name: d.name }), t('common.delete'), t('common.cancel'))) update(plan.id, p => void p.days.splice(di, 1));
              }}
            />
          </Row>
          {!!plan.schedule?.includes(d.id) && (
            <Txt muted small style={{ marginTop: -space.xs, marginBottom: space.sm }}>
              {t('plans.onDays', { days: [0, 1, 2, 3, 4, 5, 6].filter(w => plan.schedule?.[w] === d.id).map(w => weekdayName(w, 'long')).join(', ') })}
            </Txt>
          )}
          {d.items.length === 0 && <Empty>{t('plans.noExercises')}</Empty>}
          {d.items.map((it, ii) => {
            const ex = findExercise(it.exerciseId, custom);
            const hint = ex.kind === 'time' ? t('plans.setsSeconds') : ex.kind === 'cardio' ? t('plans.setsMinutes') : t('plans.setsReps');
            return (
              <View key={`${it.exerciseId}-${ii}`}>
                {ii > 0 && <Divider />}
                <Row>
                  <Grow>
                    <Txt numberOfLines={1}>{exName(ex)}</Txt>
                    <Txt muted small>
                      {hint}
                    </Txt>
                  </Grow>
                  <NumberInput
                    value={it.sets}
                    onChange={v => v && update(plan.id, p => void (p.days[di].items[ii].sets = Math.max(1, Math.round(v))))}
                    style={{ width: 56, textAlign: 'center' }}
                    accessibilityLabel={`${exName(ex)} sets`}
                  />
                  <Txt muted>×</Txt>
                  <NumberInput
                    value={it.reps}
                    onChange={v => v && update(plan.id, p => void (p.days[di].items[ii].reps = Math.max(1, Math.round(v))))}
                    style={{ width: 62, textAlign: 'center' }}
                    accessibilityLabel={`${exName(ex)} ${hint}`}
                  />
                  <IconButton icon="close" size={18} color={colors.text2} label={`${t('common.delete')} ${exName(ex)}`} onPress={() => update(plan.id, p => void p.days[di].items.splice(ii, 1))} />
                </Row>
              </View>
            );
          })}
          <Button small variant="ghost" icon="add" title={t('workout.addExercise')} onPress={() => setPickFor(di)} style={{ alignSelf: 'flex-start', marginTop: space.sm }} />
        </Card>
      ))}
      <Button
        variant="ghost"
        icon="add"
        title={t('plans.addDay')}
        onPress={() => update(plan.id, p => void p.days.push({ id: uid(), name: t('plans.dayName', { n: p.days.length + 1 }), items: [] }))}
        style={{ marginBottom: space.sm }}
      />
      <Button
        variant="danger"
        title={t('plans.deletePlan')}
        onPress={async () => {
          if (!(await confirm(t('plans.deletePlanConfirm'), t('common.delete'), t('common.cancel')))) return;
          router.back();
          deletePlan(plan.id);
        }}
      />
      <ExercisePicker
        visible={pickFor !== null}
        onClose={() => setPickFor(null)}
        onPick={exId => {
          const di = pickFor;
          if (di === null) return;
          const ex = findExercise(exId, useApp.getState().customExercises);
          const reps = ex.kind === 'time' ? 30 : ex.kind === 'cardio' ? 20 : 10;
          update(plan.id, p => void p.days[di].items.push({ exerciseId: exId, sets: ex.kind === 'cardio' ? 1 : 3, reps }));
        }}
      />
    </Screen>
  );
}
