// ONE DAY OF MY WEEK (e.g. Monday): that day's workout (or "Rest day") and that day's meals.
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GuideInfo } from '@/components/GuideLinks';
import { PlanMealsList } from '@/components/PlanMealsList';
import { Thumb } from '@/components/PlanPhotos';
import { Button, Card, CardTitle, Row, Screen, Txt } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useExName } from '@/lib/names';
import { useStartWorkout } from '@/lib/workouts';
import { STEP_GOAL } from '@/plan/planMath';
import { weekdayName, weekdayOf } from '@/plan/workoutPlan';
import type { Exercise, PlanItem } from '@/store/types';
import { findExercise, useApp } from '@/store/useApp';
import { colors, space } from '@/theme';

function itemText(ex: Exercise, it: PlanItem) {
  if (ex.kind === 'cardio') return `${it.reps} min`;
  if (ex.kind === 'time') return `${it.sets} × ${it.reps} s`;
  return `${it.sets} × ${it.reps}`;
}

export default function PlanDayPage() {
  const { t } = useTranslation();
  const exName = useExName();
  const { d } = useLocalSearchParams<{ d: string }>();
  const day = Math.min(6, Math.max(0, Number(d) || 0));
  const isToday = day === weekdayOf();
  const plan = useApp(s => s.plans.find(p => p.id === s.currentPlan?.planId && p.schedule));
  const custom = useApp(s => s.customExercises);
  const hasMeals = useApp(s => !!s.mealPlan);
  const { startPlanDay } = useStartWorkout();
  const workout = plan?.schedule?.[day] ? plan.days.find(x => x.id === plan.schedule![day]) : undefined;

  return (
    <Screen title={weekdayName(day, 'long')} back gym={!!workout}>
      {!plan ? (
        <Card>
          <CardTitle icon="workout">{t('plans.noWorkoutPlan')}</CardTitle>
          <Button title={t('plans.makeWorkout')} onPress={() => router.push('/plan/workout-setup')} />
        </Card>
      ) : workout ? (
        <Card>
          <CardTitle icon="workout" right={<Button small variant="ghost" title={t('plans.change')} onPress={() => router.push({ pathname: '/plan/[id]', params: { id: plan.id } })} />}>
            {workout.name}
          </CardTitle>
          {plan.made && (
            <Txt muted small style={{ marginBottom: space.sm }}>
              {t('plans.aboutMin', { n: plan.made.minutes })}
            </Txt>
          )}
          {workout.items.map((it, i) => {
            const ex = findExercise(it.exerciseId, custom);
            return (
              <Row key={i} style={{ minHeight: 44 }}>
                <Txt style={{ flex: 1 }}>{exName(ex)}</Txt>
                <Txt muted>{itemText(ex, it)}</Txt>
                <GuideInfo exerciseId={ex.id} name={exName(ex)} />
              </Row>
            );
          })}
          <Button title={t('plans.startThis')} icon="play" style={{ marginTop: space.md }} onPress={() => startPlanDay(plan.id, workout.id)} />
        </Card>
      ) : (
        <Card>
          <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
            <Thumb photo="rest" size={64} rounded={12} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>{t('plans.restDay')}</Text>
              <Txt muted small>
                {t('plans.restText', { steps: STEP_GOAL.toLocaleString(deviceLocale()) })}
              </Txt>
            </View>
          </Row>
          {isToday && <Button variant="ghost" title={t('plans.trainAnyway')} style={{ marginTop: space.md }} onPress={() => router.navigate('/(tabs)/workout')} />}
        </Card>
      )}

      <Card>
        <CardTitle icon="food">{t('plans.meals')}</CardTitle>
        {hasMeals ? (
          <PlanMealsList day={day} isToday={isToday} />
        ) : (
          <Button title={t('plans.makeMeal')} onPress={() => router.push('/plan/meal-setup')} />
        )}
      </Card>
    </Screen>
  );
}
