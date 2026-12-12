// TODAY: streak & badges, workout card, water, steps, food and body weight.
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Big, Button, Card, CardTitle, Divider, Grow, IconButton, Input, Meter, NumberInput, Row, Screen, Segmented, toast, Txt } from '@/components/ui';
import { PlanMealsList } from '@/components/PlanMealsList';
import { StepsCard } from '@/components/StepsCard';
import { StreakCard } from '@/components/StreakCard';
import { defaultMeal, MEALS } from '@/food/meals';
import { deviceLocale } from '@/i18n';
import { useEnergy, useUnits } from '@/lib/names';
import { clock, dayKey, fmtInt, keyToMs, kgTo, longDate, shortDate, toKcal, toKg } from '@/lib/util';
import { useStartWorkout } from '@/lib/workouts';
import { checkInDue } from '@/plan/checkIn';
import { weekdayOf } from '@/plan/workoutPlan';
import type { EnergyUnit, Meal } from '@/store/types';
import { dayLog, useApp } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';
import { colors, photoTextShadow, space } from '@/theme';


function WorkoutCard() {
  const { t } = useTranslation();
  const active = useApp(s => s.active);
  const workouts = useApp(s => s.workouts);
  const plans = useApp(s => s.plans);
  const currentPlan = useApp(s => s.currentPlan);
  const { startPlanDay, startEmpty } = useStartWorkout();
  const now = useNow(!!active, 1000);

  const today = dayKey();
  const doneToday = workouts.filter(w => dayKey(w.end ?? w.start) === today).map(w => w.name);
  const plan = plans.find(p => p.id === currentPlan?.planId);
  // A plan with a weekly schedule (made in the Plans tab) shows today's workout, or a rest day.
  const scheduled = plan?.schedule ? (plan.schedule[weekdayOf()] ?? null) : undefined;
  const next = scheduled !== undefined ? plan?.days.find(d => d.id === scheduled) : plan?.days[Math.min(currentPlan?.dayIndex ?? 0, plan.days.length - 1)];

  if (active?.started === false) {
    return (
      <Card>
        <CardTitle icon="workout">{t('today.readyTitle')}</CardTitle>
        <Txt muted style={{ marginBottom: space.md }}>
          {t('today.readyText', { name: active.name })}
        </Txt>
        <Button title={t('today.goToWorkout')} onPress={() => router.navigate('/(tabs)/workout')} />
      </Card>
    );
  }
  if (active) {
    return (
      <Card>
        <CardTitle icon="workout">{t('today.inProgress')}</CardTitle>
        <Txt muted style={{ marginBottom: space.md }}>
          {active.name} · {clock((now - active.start) / 1000)}
        </Txt>
        <Button title={t('today.continue')} onPress={() => router.navigate('/(tabs)/workout')} />
      </Card>
    );
  }
  return (
    <Card>
      <CardTitle icon="workout">{t('today.workoutTitle')}</CardTitle>
      {doneToday.length > 0 && <Txt style={{ marginBottom: space.sm }}>✅ {t('today.doneToday', { names: doneToday.join(', ') })}</Txt>}
      {scheduled === null ? (
        <>
          <Txt style={{ marginBottom: space.md }}>{t('plans.restToday')}</Txt>
          <Row>
            <Grow>
              <Button variant="ghost" title={t('plans.seeWeek')} onPress={() => router.navigate('/(tabs)/plans')} />
            </Grow>
            <Grow>
              <Button variant="ghost" title={t('plans.trainAnyway')} onPress={() => router.navigate('/(tabs)/workout')} />
            </Grow>
          </Row>
        </>
      ) : plan && next && next.items.length > 0 ? (
        <>
          <Txt muted small>
            {scheduled !== undefined ? t('plans.todayInPlan') : t('today.nextInPlan')}
          </Txt>
          <Txt style={{ marginVertical: space.sm }}>
            <Txt bold>{next.name}</Txt>
            <Txt muted> · {t('common.exercise', { count: next.items.length })}</Txt>
          </Txt>
          <Button title={t('today.startDay', { name: next.name })} onPress={() => startPlanDay(plan.id, next.id)} />
        </>
      ) : (
        <Button title={t('today.startWorkout')} onPress={startEmpty} />
      )}
    </Card>
  );
}

/** Once a week (from 2 weeks after the plan was made): the check-in is ready. Stays until it's opened and finished. */
function CheckInCard({ now }: { now: number }) {
  const { t } = useTranslation();
  const due = useApp(s => checkInDue(s.profile, s.settings.lastCheckIn, now));
  if (!due) return null;
  return (
    <Card style={{ borderColor: colors.accent }}>
      <CardTitle icon="scale">{t('checkIn.cardTitle')}</CardTitle>
      <Txt muted style={{ marginBottom: space.md }}>
        {t('checkIn.cardText')}
      </Txt>
      <Button title={t('checkIn.open')} onPress={() => router.push('/check-in')} />
    </Card>
  );
}

/** Today's meals from the meal plan, with "I ate it". */
function PlanMealsCard() {
  const { t } = useTranslation();
  const hasPlan = useApp(s => !!s.mealPlan);
  if (!hasPlan) return null;
  return (
    <Card>
      <CardTitle icon="meal">{t('plans.mealsToday')}</CardTitle>
      <PlanMealsList day={weekdayOf()} isToday />
      <Txt muted small style={{ marginTop: space.sm }}>
        {t('plans.ateElse')}
      </Txt>
    </Card>
  );
}

function WaterCard() {
  const { t } = useTranslation();
  const days = useApp(s => s.days);
  const goal = useApp(s => s.settings.waterGoalMl);
  const glass = useApp(s => s.settings.glassMl);
  const addWater = useApp(s => s.addWater);
  const ml = dayLog(days).waterMl;
  return (
    <Card style={{ flex: 1, minWidth: 260 }}>
      <CardTitle icon="water">{t('today.water')}</CardTitle>
      <Big value={`${fmtInt(ml, deviceLocale())} ml`} of={t('today.waterOf', { goal: fmtInt(goal, deviceLocale()) })} />
      <Meter value={ml} goal={goal} />
      <Row>
        <Button variant="ghost" icon="remove" title="" label={t('today.removeGlass')} onPress={() => addWater(-glass)} style={{ flex: 1 }} />
        <Button title={t('today.glass', { ml: glass })} onPress={() => addWater(glass)} style={{ flex: 2 }} />
      </Row>
    </Card>
  );
}

function FoodCard() {
  const { t } = useTranslation();
  const days = useApp(s => s.days);
  const goal = useApp(s => s.settings.calorieGoal);
  const proteinGoal = useApp(s => s.settings.proteinGoal);
  const addFood = useApp(s => s.addFood);
  const removeFood = useApp(s => s.removeFood);
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState<number | undefined>();
  const [protein, setProtein] = useState<number | undefined>();
  const [meal, setMeal] = useState<Meal>(defaultMeal);
  const energy = useEnergy();
  // The by-hand box can take kJ or kcal, whatever the label says (starts on the app's unit).
  const [inUnit, setInUnit] = useState<EnergyUnit>(energy.unit);
  const food = dayLog(days).food;
  const total = food.reduce((a, f) => a + f.kcal, 0);
  const totalProtein = food.reduce((a, f) => a + (f.protein ?? 0), 0);
  const loc = deviceLocale();

  const add = () => {
    if (kcal === undefined) return toast(t('today.typeCalories', { unit: inUnit }));
    addFood({ name: name.trim() || t(`today.meals.${meal}`), kcal: Math.round(toKcal(kcal, inUnit)), protein: protein === undefined ? undefined : Math.round(protein), meal });
    setName('');
    setKcal(undefined);
    setProtein(undefined);
  };

  return (
    <Card>
      <CardTitle icon="food">{t(energy.unit === 'kJ' ? 'today.foodKj' : 'today.food')}</CardTitle>
      <Big value={fmtInt(energy.show(total), loc)} of={t('today.caloriesOf', { goal: fmtInt(energy.show(goal), loc), unit: energy.unit })} />
      <Meter value={total} goal={goal} />
      <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }} wrap>
        <Txt muted small>
          {total <= goal
            ? t('today.left', { n: fmtInt(energy.show(goal - total), loc), unit: energy.unit })
            : t('today.over', { n: fmtInt(energy.show(total - goal), loc), unit: energy.unit })}
        </Txt>
        <Txt muted small>
          {t('today.protein', { n: fmtInt(totalProtein, loc), goal: proteinGoal })}
        </Txt>
      </Row>
      {MEALS.filter(m => food.some(f => f.meal === m)).map(m => (
        <View key={m} style={{ marginBottom: space.sm }}>
          <Txt muted small bold>
            {t(`today.meals.${m}`)}
          </Txt>
          {food
            .filter(f => f.meal === m)
            .map(f => (
              <Row key={f.id} style={{ minHeight: 40 }}>
                <Grow>
                  <Txt numberOfLines={1}>{f.name}</Txt>
                  {f.amount !== undefined && (
                    <Txt muted small>
                      {fmtInt(f.amount, loc)} {f.unit ?? 'g'}
                    </Txt>
                  )}
                </Grow>
                {f.protein !== undefined && <Txt muted small>{f.protein} g</Txt>}
                <Txt muted>{energy.fmt(f.kcal)}</Txt>
                <IconButton icon="close" size={18} color={colors.text2} label={`${t('common.delete')} ${f.name}`} onPress={() => removeFood(f.id)} />
              </Row>
            ))}
        </View>
      ))}
      <Divider />
      <Segmented<Meal> value={meal} onChange={setMeal} options={MEALS.map(m => ({ value: m, label: t(`today.meals.${m}`) }))} />
      <Row style={{ marginBottom: space.md }}>
        <Grow>
          <Button icon="add" title={t('food.searchTitle')} onPress={() => router.push({ pathname: '/food/search', params: { meal } })} />
        </Grow>
        <Button variant="ghost" icon="mic" title="" label={t('food.voiceButton')} onPress={() => router.push({ pathname: '/food/voice', params: { meal } })} />
        <Button variant="ghost" icon="barcode" title="" label={t('food.scan')} onPress={() => router.push({ pathname: '/food/scan', params: { meal } })} />
      </Row>
      <Txt muted small bold style={{ marginBottom: space.xs }}>
        {t('today.orByHand')}
      </Txt>
      <Input value={name} onChangeText={setName} placeholder={t('today.foodName')} accessibilityLabel={t('today.foodName')} style={{ marginBottom: space.sm }} />
      <Row style={{ marginBottom: space.sm }}>
        <Grow>
          <NumberInput value={kcal} onChange={setKcal} placeholder={inUnit} accessibilityLabel={inUnit} />
        </Grow>
        {/* Type it just as the label shows it (kJ or kcal). */}
        <Segmented<EnergyUnit>
          value={inUnit}
          onChange={setInUnit}
          options={[
            { value: 'kJ', label: 'kJ' },
            { value: 'kcal', label: 'kcal' },
          ]}
          style={{ width: 130, marginBottom: 0 }}
        />
      </Row>
      {kcal !== undefined && inUnit !== energy.unit && (
        <Txt muted small style={{ marginTop: -space.xs, marginBottom: space.sm }}>
          = {energy.fmt(toKcal(kcal, inUnit))}
        </Txt>
      )}
      <Row>
        <Grow>
          <NumberInput value={protein} onChange={setProtein} placeholder={t('today.foodProtein')} accessibilityLabel={t('today.foodProtein')} />
        </Grow>
        <Button small title={t('common.add')} onPress={add} />
      </Row>
    </Card>
  );
}

function WeightCard() {
  const { t } = useTranslation();
  const bodyWeight = useApp(s => s.bodyWeight);
  const log = useApp(s => s.logBodyWeight);
  const { weightUnit } = useUnits();
  const [val, setVal] = useState<number | undefined>();
  const last = bodyWeight[bodyWeight.length - 1];
  const goalKg = useApp(s => s.profile?.goalKg);
  const save = () => {
    if (!val) return toast(t('today.typeWeight'));
    log(toKg(val, weightUnit));
    setVal(undefined);
    toast(t('today.weightSaved'));
  };
  return (
    <Card>
      <CardTitle icon="scale">{t('today.bodyWeight')}</CardTitle>
      <Txt muted small style={{ marginBottom: space.sm }}>
        {last ? t('today.lastWeight', { w: `${kgTo(last.kg, weightUnit)} ${weightUnit}`, date: shortDate(keyToMs(last.date), deviceLocale()) }) : t('today.weighIn')}
      </Txt>
      {goalKg !== undefined && (
        <Txt small style={{ marginBottom: space.sm, color: colors.accent }}>
          {t('today.goalWeight', { w: `${kgTo(goalKg, weightUnit)} ${weightUnit}` })}
        </Txt>
      )}
      <Row>
        <Grow>
          <NumberInput decimal value={val} onChange={setVal} placeholder={t('today.weightPlaceholder', { unit: weightUnit })} accessibilityLabel={t('today.weightPlaceholder', { unit: weightUnit })} onSubmitEditing={save} />
        </Grow>
        <Button small title={t('common.save')} onPress={save} />
      </Row>
    </Card>
  );
}

export default function Today() {
  const { t } = useTranslation();
  const now = useNow(true, 60_000); // refreshes the date each minute (e.g. after midnight)
  const date = longDate(now, deviceLocale());
  // New here: ask the welcome questions once (they can say "Not now", which is remembered).
  // <Redirect> waits until navigation is ready, which a plain router.push on start-up doesn't.
  const needsWelcome = useApp(s => !s.settings.welcome && !s.profile);
  if (needsWelcome) return <Redirect href="/welcome" />;
  return (
    <Screen title={t('tabs.today')} right={<IconButton icon="settings" label={t('tabs.settings')} onPress={() => router.push('/settings')} />}>
      <Txt style={{ marginBottom: space.md, marginLeft: space.xs, color: colors.onPhoto, ...photoTextShadow }}>
        {date}
      </Txt>
      <StreakCard />
      <CheckInCard now={now} />
      <WorkoutCard />
      <Row gap={space.md} wrap style={{ alignItems: 'stretch' }}>
        <WaterCard />
        <StepsCard />
      </Row>
      <PlanMealsCard />
      <FoodCard />
      <WeightCard />
    </Screen>
  );
}
