// PLANS: your week, Monday to Sunday: each day's workout (or "Rest day") and meals. Tap a day to
// see it. If there's no workout or meal plan yet, big buttons ask a few questions and make one.
// "Change my workout plan" and "Change my meal plan" each give two ways: answer the questions again,
// or change it yourself.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Thumb } from '@/components/PlanPhotos';
import { Sheet } from '@/components/Sheet';
import { Button, Card, Screen, SectionTitle, Tag } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { kgTo } from '@/lib/util';
import { makePlan } from '@/plan/planMath';
import type { PlanPhoto } from '@/plan/photos';
import { weekdayName, weekdayOf } from '@/plan/workoutPlan';
import { useApp } from '@/store/useApp';
import { colors, font, photoTextShadow, radius, space } from '@/theme';

function MakeCard({ photo, title, text, button, onPress, second }: { photo: PlanPhoto; title: string; text: string; button: string; onPress: () => void; second?: { title: string; onPress: () => void } }) {
  const { t } = useTranslation();
  return (
    <Card>
      <View style={st.makeTop}>
        <Thumb photo={photo} size={72} rounded={14} />
        <View style={{ flex: 1 }}>
          <Text style={st.makeTitle}>{title}</Text>
          <Text style={st.muted}>{t('plans.quick')}</Text>
        </View>
      </View>
      <Text style={[st.muted, { marginVertical: space.md }]}>{text}</Text>
      <Button title={button} onPress={onPress} />
      {second && <Button variant="ghost" icon="edit" title={second.title} style={{ marginTop: space.sm }} onPress={second.onPress} />}
    </Card>
  );
}

export default function Plans() {
  const { t } = useTranslation();
  const energy = useEnergy();
  const profile = useApp(s => s.profile);
  const kcal = useApp(s => s.settings.calorieGoal);
  const weightUnit = useApp(s => s.settings.weightUnit);
  const plan = useApp(s => s.plans.find(p => p.id === s.currentPlan?.planId && p.schedule));
  const mealPlan = useApp(s => s.mealPlan);
  const today = weekdayOf();
  const [choosing, setChoosing] = useState<'workout' | 'meal' | null>(null);
  const go = (open: () => void) => {
    setChoosing(null);
    open();
  };
  // Two ways to change a plan: the app makes it from your answers, or you change it yourself.
  const choices =
    choosing === 'workout'
      ? ([
          ['ask', 'check', t('plans.askAgain'), t('plans.askAgainWorkoutText'), () => router.push('/plan/workout-setup')],
          ['own', 'edit', t('plans.changeOwnWorkouts'), t('plans.changeOwnWorkoutsText'), () => plan && router.push({ pathname: '/plan/[id]', params: { id: plan.id } })],
        ] as const)
      : ([
          ['ask', 'check', t('plans.askAgain'), t('plans.askAgainText'), () => router.push('/plan/meal-setup')],
          ['own', 'edit', t('plans.makeOwn'), t('plans.makeOwnText'), () => router.push('/plan/my-meals')],
        ] as const);

  const goalDate = profile ? makePlan(profile).goalDate : undefined;
  const goalLine =
    goalDate && profile?.goalKg !== undefined
      ? t('plans.goalLine', {
          goal: t('welcome.plan.reach', {
            w: `${kgTo(profile.goalKg, weightUnit)} ${weightUnit}`,
            date: new Date(goalDate).toLocaleDateString(deviceLocale(), { day: 'numeric', month: 'long' }),
          }),
          food: energy.fmt(kcal),
        })
      : t('plans.foodLine', { food: energy.fmt(kcal) });

  return (
    <Screen title={t('tabs.plans')}>
      <Text style={st.lead}>{goalLine}</Text>

      {!plan && (
        <MakeCard photo="arm" title={t('plans.workoutCard')} text={t('plans.workoutCardText')} button={t('plans.makeWorkout')} onPress={() => router.push('/plan/workout-setup')} />
      )}
      {!mealPlan && (
        <MakeCard
          photo="plate"
          title={t('plans.mealCard')}
          text={t('plans.mealCardText', { food: energy.fmt(kcal) })}
          button={t('plans.makeMeal')}
          onPress={() => router.push('/plan/meal-setup')}
          second={{ title: t('plans.makeOwn'), onPress: () => router.push('/plan/my-meals') }}
        />
      )}

      {(plan || mealPlan) && (
        <>
          <SectionTitle>{t('plans.myWeek')}</SectionTitle>
          <Text style={[st.lead, { marginTop: -space.xs }]}>{t('plans.tapDay')}</Text>
          {mealPlan?.own && (
            <View style={{ alignSelf: 'flex-start', marginBottom: space.sm, marginHorizontal: space.xs }}>
              <Tag accent>{t('plans.ownTag')}</Tag>
            </View>
          )}
          {[0, 1, 2, 3, 4, 5, 6].map(d => {
            const dayId = plan?.schedule?.[d];
            const workout = dayId ? plan?.days.find(x => x.id === dayId) : undefined;
            const meals = mealPlan?.days[d]?.length ?? 0;
            const isToday = d === today;
            const name = weekdayName(d, 'long');
            const workoutText = !plan ? t('plans.noWorkoutPlan') : workout ? workout.name : t('plans.restDay');
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={`${name}${isToday ? `, ${t('tabs.today')}` : ''}. ${workoutText}${meals ? `. ${t('plans.mealsCount', { count: meals })}` : ''}`}
                onPress={() => router.push({ pathname: '/plan/day/[d]', params: { d: String(d) } })}
                style={({ pressed }) => [st.day, isToday && st.dayToday, pressed && { opacity: 0.85 }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={st.dayTop}>
                    <Text style={st.dayName}>{name}</Text>
                    {isToday && <Text style={st.todayTag}>{t('plans.todayTag')}</Text>}
                  </View>
                  <Text style={st.dayLine} numberOfLines={1}>
                    <Text style={workout ? { color: workout.name === t('planMaker.cardioDay') ? '#7fd1ff' : '#ffb088', fontWeight: '700' } : { color: colors.text2 }}>
                      {workoutText}
                    </Text>
                    {meals > 0 && <Text style={{ color: colors.text2 }}>{`  ·  ${t('plans.mealsCount', { count: meals })}`}</Text>}
                  </Text>
                </View>
                <Icon name="chevron" size={20} color={colors.text2} />
              </Pressable>
            );
          })}
        </>
      )}

      <View style={{ gap: space.sm, marginTop: space.md }}>
        {plan && <Button variant="ghost" icon="edit" title={t('plans.changeWorkout')} onPress={() => setChoosing('workout')} />}
        {mealPlan && <Button variant="ghost" icon="edit" title={t('plans.changeMeal')} onPress={() => setChoosing('meal')} />}
        <Button variant="ghost" icon="plans" title={t('plans.allPlans')} onPress={() => router.push('/plan/all')} />
      </View>

      <Sheet visible={choosing !== null} title={choosing === 'workout' ? t('plans.changeWorkout') : t('plans.changeMeal')} onClose={() => setChoosing(null)}>
        <View style={{ gap: space.sm }}>
          {choices.map(([key, icon, title, text, open]) => (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${title}. ${text}`} onPress={() => go(open)} style={({ pressed }) => [st.choice, pressed && { opacity: 0.85 }]}>
              <View style={st.choiceIcon}>
                <Icon name={icon} size={22} color={colors.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.choiceTitle}>{title}</Text>
                <Text style={st.muted}>{text}</Text>
              </View>
              <Icon name="chevron" size={20} color={colors.text2} />
            </Pressable>
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}

const st = StyleSheet.create({
  lead: { color: colors.onPhoto, fontSize: font.body, marginBottom: space.md, marginHorizontal: space.xs, ...photoTextShadow },
  makeTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  makeTitle: { color: colors.text, fontSize: 19, fontWeight: '800' },
  muted: { color: colors.text2, fontSize: font.small + 1, lineHeight: 20 },
  day: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 60,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.glassLine,
    backgroundColor: colors.glass,
    marginBottom: space.sm,
  },
  dayToday: { borderColor: colors.accent, borderWidth: 2 },
  dayTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dayName: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  todayTag: { backgroundColor: colors.accent, color: colors.accentInk, fontSize: 11, fontWeight: '800', borderRadius: 8, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 2 },
  dayLine: { fontSize: font.small + 1, marginTop: 2 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 76, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2 },
  choiceIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  choiceTitle: { color: colors.text, fontSize: font.body + 1, fontWeight: '800', marginBottom: 2 },
});
