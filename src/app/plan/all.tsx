// ALL MY WORKOUT PLANS: every plan (made for you, your own, ready-made), with buttons to start a day.
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, CardTitle, Divider, Grow, Row, Screen, SectionTitle, Tag, toast, Txt } from '@/components/ui';
import { useExName } from '@/lib/names';
import { useStartWorkout } from '@/lib/workouts';
import { PLAN_TEMPLATES } from '@/store/library';
import { findExercise, useApp } from '@/store/useApp';
import { space } from '@/theme';

export default function AllPlans() {
  const { t } = useTranslation();
  const exName = useExName();
  const plans = useApp(s => s.plans);
  const custom = useApp(s => s.customExercises);
  const currentPlan = useApp(s => s.currentPlan);
  const setCurrent = useApp(s => s.setCurrentPlan);
  const createPlan = useApp(s => s.createPlan);
  const addTemplate = useApp(s => s.addPlanFromTemplate);
  const { startPlanDay } = useStartWorkout();
  const missingTemplates = PLAN_TEMPLATES.filter(tp => !plans.some(p => p.name === tp.name));

  return (
    <Screen title={t('plans.allPlans')} back>
      <Txt muted style={{ marginBottom: space.md, marginHorizontal: space.xs }}>
        {t('plans.intro')}
      </Txt>
      {plans.map(p => {
        const isCurrent = p.id === currentPlan?.planId;
        return (
          <Card key={p.id}>
            <CardTitle right={isCurrent ? <Tag accent>{t('plans.current')}</Tag> : undefined}>{p.name}</CardTitle>
            {p.description ? (
              <Txt muted small style={{ marginBottom: space.sm }}>
                {p.description}
              </Txt>
            ) : null}
            {p.days.map((d, i) => (
              <View key={d.id}>
                {i > 0 && <Divider />}
                <Row>
                  <Grow>
                    <Row gap={space.xs}>
                      <Txt bold>{d.name}</Txt>
                      {isCurrent && currentPlan?.dayIndex === i && <Tag>{t('plans.next')}</Tag>}
                    </Row>
                    <Txt muted small numberOfLines={2}>
                      {d.items.map(it => exName(findExercise(it.exerciseId, custom))).join(', ') || t('plans.noExercises')}
                    </Txt>
                  </Grow>
                  <Button small title={t('common.start')} disabled={!d.items.length} onPress={() => startPlanDay(p.id, d.id)} />
                </Row>
              </View>
            ))}
            <Row style={{ marginTop: space.md }} wrap>
              <Button small variant="ghost" icon="edit" title={t('common.edit')} onPress={() => router.push({ pathname: '/plan/[id]', params: { id: p.id } })} />
              {!isCurrent && (
                <Button
                  small
                  variant="ghost"
                  title={t('plans.makeCurrent')}
                  onPress={() => {
                    setCurrent(p.id);
                    toast(t('plans.currentSet'));
                  }}
                />
              )}
            </Row>
          </Card>
        );
      })}
      <Button
        icon="add"
        title={t('plans.newPlan')}
        onPress={() => {
          const id = createPlan(t('plans.defaultName'), t('plans.dayName', { n: 1 }));
          router.push({ pathname: '/plan/[id]', params: { id } });
        }}
      />
      {missingTemplates.length > 0 && (
        <>
          <SectionTitle>{t('plans.addReady')}</SectionTitle>
          {missingTemplates.map(tp => (
            <Card key={tp.key}>
              <Row>
                <Grow>
                  <Txt bold>{tp.name}</Txt>
                  <Txt muted small>
                    {tp.description}
                  </Txt>
                </Grow>
                <Button
                  small
                  variant="ghost"
                  icon="add"
                  title={t('common.add')}
                  onPress={() => {
                    addTemplate(tp.key);
                    toast(t('plans.added'));
                  }}
                />
              </Row>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
