// SETTINGS: account & sync, goals, steps, reminders, units, language, your own exercises, backup / restore, delete everything.
import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, Share, View } from 'react-native';

import { StepsSettings } from '@/components/StepsCard';
import { AccountCard } from '@/components/AccountCard';
import { RemindersSettings } from '@/components/ReminderControls';
import { WidgetsSettings } from '@/components/WidgetsSettings';
import { Button, Card, CardTitle, confirm, Divider, Field, Grow, IconButton, NumberInput, Row, Screen, Segmented, Tag, toast, Txt } from '@/components/ui';
import { deviceLocale, LANGUAGES } from '@/i18n';
import { dayKey } from '@/lib/util';
import { useEnergy } from '@/lib/names';
import { goalDateWithSteps, STEP_GOAL } from '@/plan/planMath';
import type { DistanceUnit, EnergyUnit, Settings as S, WeightUnit } from '@/store/types';
import { useApp } from '@/store/useApp';
import { useSync } from '@/sync/sync';
import { useTimers } from '@/timers/useTimers';
import { colors, space } from '@/theme';

function NumSetting({ k, label, min }: { k: keyof S; label: string; min: number }) {
  const { t } = useTranslation();
  const value = useApp(s => s.settings[k]) as number;
  const setSetting = useApp(s => s.setSetting);
  return (
    <Field label={label}>
      <NumberInput
        value={value}
        accessibilityLabel={label}
        onChange={v => {
          if (v !== undefined && v >= min) setSetting(k, Math.round(v) as never);
        }}
        onBlur={() => toast(t('settings.saved'))}
      />
    </Field>
  );
}

/** Shown when the step goal is under 10,000: it's allowed, but it slows progress down. */
function StepGoalNote() {
  const { t } = useTranslation();
  const steps = useApp(s => s.settings.stepGoal);
  const profile = useApp(s => s.profile);
  const setSetting = useApp(s => s.setSetting);
  if (steps >= STEP_GOAL) return null;
  const loc = deviceLocale();
  const day = (ms: number) => new Date(ms).toLocaleDateString(loc, { day: 'numeric', month: 'long' });
  const later = profile ? goalDateWithSteps(profile, steps) : undefined;
  const normal = profile ? goalDateWithSteps(profile, STEP_GOAL) : undefined;
  const text =
    later === Infinity
      ? t('settings.stepsTooFew')
      : later && normal
        ? t('settings.stepsSlower', { n: steps.toLocaleString(loc), later: day(later), date: day(normal) })
        : t('settings.stepsSlowerNoDate');
  return (
    <View style={{ borderRadius: 14, backgroundColor: 'rgba(255,176,136,0.14)', borderWidth: 1, borderColor: 'rgba(255,176,136,0.5)', padding: space.md, marginBottom: space.md }}>
      <Txt bold style={{ color: '#ffb088' }}>
        {t('settings.stepsBest')}
      </Txt>
      <Txt small style={{ marginTop: space.xs, marginBottom: space.sm }}>
        {text}
      </Txt>
      <Button small title={t('settings.keep10k')} onPress={() => setSetting('stepGoal', STEP_GOAL)} />
    </View>
  );
}

/** The daily food goal, shown and typed in kcal or kJ (always saved in kcal). */
function EnergyGoal() {
  const { t } = useTranslation();
  const goal = useApp(s => s.settings.calorieGoal);
  const setSetting = useApp(s => s.setSetting);
  const energy = useEnergy();
  const label = t('settings.calorieGoal', { unit: energy.unit });
  return (
    <Field label={label}>
      <NumberInput
        value={energy.show(goal)}
        accessibilityLabel={label}
        onChange={v => {
          // Not rounded, so a goal typed in kJ shows exactly the same number again.
          if (v !== undefined && energy.fromInput(v) >= 500) setSetting('calorieGoal', energy.fromInput(v));
        }}
        onBlur={() => toast(t('settings.saved'))}
      />
    </Field>
  );
}

async function exportBackup() {
  const data = JSON.stringify(useApp.getState(), (k, v) => (typeof v === 'function' || k === 'hydrated' || k === 'sync' ? undefined : v), 1);
  const name = `multistride-backup-${dayKey()}.json`;
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  await Share.share({ title: name, message: data });
}

async function readPicked(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  if (Platform.OS === 'web' && asset.file) return asset.file.text();
  return new File(asset.uri).text();
}

export default function Settings() {
  const { t } = useTranslation();
  const settings = useApp(s => s.settings);
  const custom = useApp(s => s.customExercises);
  const setSetting = useApp(s => s.setSetting);
  const deleteCustom = useApp(s => s.deleteCustomExercise);
  const importAll = useApp(s => s.importAll);
  const resetAll = useApp(s => s.resetAll);
  const stopRest = useTimers(s => s.stopRest);
  const signedIn = useSync(s => !!s.session);

  const restore = async () => {
    try {
      const text = await readPicked();
      if (text === null) return;
      const data = JSON.parse(text);
      if (!(await confirm(t('settings.importConfirm'), t('settings.importBackup'), t('common.cancel')))) return;
      importAll(data);
      toast(t('settings.restored'));
    } catch {
      toast(t('settings.badBackup'));
    }
  };

  const hasProfile = useApp(s => !!s.profile);
  return (
    <Screen title={t('tabs.settings')} back>
      <AccountCard />

      <Card>
        <CardTitle icon="trendDown">{t('settings.myPlan')}</CardTitle>
        <Txt muted style={{ marginBottom: space.md }}>
          {hasProfile ? t('settings.myPlanHint') : t('settings.myPlanNone')}
        </Txt>
        <Button
          title={hasProfile ? t('settings.seePlan') : t('settings.makePlan')}
          icon={hasProfile ? 'chevron' : 'star'}
          onPress={() => router.push(hasProfile ? { pathname: '/welcome', params: { show: 'plan' } } : '/welcome')}
        />
      </Card>

      <Card>
        <CardTitle>{t('settings.goals')}</CardTitle>
        <Row wrap gap={space.md}>
          <NumSetting k="waterGoalMl" label={t('settings.waterGoal')} min={100} />
          <NumSetting k="glassMl" label={t('settings.glassSize')} min={50} />
        </Row>
        <Row wrap gap={space.md}>
          <NumSetting k="stepGoal" label={t('settings.stepGoal')} min={100} />
          <EnergyGoal />
        </Row>
        <StepGoalNote />
        <Row wrap gap={space.md}>
          <NumSetting k="proteinGoal" label={t('settings.proteinGoal')} min={10} />
          <NumSetting k="restSeconds" label={t('settings.restSeconds')} min={10} />
        </Row>
      </Card>

      <StepsSettings />

      <RemindersSettings />

      <WidgetsSettings />

      <Card>
        <CardTitle>{t('settings.training')}</CardTitle>
        <Txt muted small style={{ marginBottom: space.xs }}>
          {t('settings.weightUnit')}
        </Txt>
        <Segmented<WeightUnit>
          value={settings.weightUnit}
          onChange={v => setSetting('weightUnit', v)}
          options={[
            { value: 'kg', label: 'kg' },
            { value: 'lb', label: 'lb' },
          ]}
        />
        <Txt muted small style={{ marginBottom: space.xs }}>
          {t('settings.distanceUnit')}
        </Txt>
        <Segmented<DistanceUnit>
          value={settings.distanceUnit}
          onChange={v => setSetting('distanceUnit', v)}
          options={[
            { value: 'km', label: 'km' },
            { value: 'mi', label: 'mi' },
          ]}
        />
        <Txt muted small style={{ marginBottom: space.xs }}>
          {t('settings.energyUnit')}
        </Txt>
        <Segmented<EnergyUnit>
          value={settings.energyUnit ?? 'kcal'}
          onChange={v => setSetting('energyUnit', v)}
          options={[
            { value: 'kJ', label: 'kJ' },
            { value: 'kcal', label: 'kcal' },
          ]}
        />
        <Txt muted small style={{ marginBottom: space.xs }}>
          {t('settings.language')}
        </Txt>
        <Segmented<string>
          value={settings.language}
          onChange={v => setSetting('language', v)}
          options={[{ value: 'auto', label: t('settings.languageAuto') }, ...LANGUAGES.map(l => ({ value: l.code, label: l.name }))]}
        />
      </Card>

      <Card>
        <CardTitle>{t('settings.look')}</CardTitle>
        <Txt muted small style={{ marginBottom: space.xs }}>
          {t('settings.photos')}
        </Txt>
        <Segmented<'on' | 'off'>
          value={settings.photoBackgrounds === false ? 'off' : 'on'}
          onChange={v => setSetting('photoBackgrounds', v === 'on')}
          options={[
            { value: 'on', label: t('settings.photosOn') },
            { value: 'off', label: t('settings.photosOff') },
          ]}
        />
        <Txt muted small style={{ marginBottom: space.xs }}>
          {t('settings.workoutView')}
        </Txt>
        <Segmented<'focus' | 'list'>
          value={settings.workoutView ?? 'focus'}
          onChange={v => setSetting('workoutView', v)}
          options={[
            { value: 'focus', label: t('workout.view.focus') },
            { value: 'list', label: t('workout.view.list') },
          ]}
        />
        <Txt muted small>
          {t('settings.photoCredits')}
        </Txt>
      </Card>

      <Card>
        <CardTitle>{t('settings.myExercises')}</CardTitle>
        {custom.length === 0 && (
          <Txt muted small>
            {t('settings.noCustom')}
          </Txt>
        )}
        {custom.map((e, i) => (
          <View key={e.id}>
            {i > 0 && <Divider />}
            <Row>
              <Grow>
                <Txt>{e.name}</Txt>
              </Grow>
              <Tag>{t(`groups.${e.group}`)}</Tag>
              <IconButton
                icon="delete"
                size={20}
                color={colors.text2}
                label={`${t('common.delete')} ${e.name}`}
                onPress={() => {
                  if (!deleteCustom(e.id)) toast(t('settings.exerciseInUse'));
                }}
              />
            </Row>
          </View>
        ))}
      </Card>

      <Card>
        <CardTitle>{t('settings.backup')}</CardTitle>
        <Txt muted small style={{ marginBottom: space.md }}>
          {t('settings.backupHint')}
        </Txt>
        <Row>
          <Button variant="ghost" title={t('settings.exportBackup')} onPress={exportBackup} style={{ flex: 1 }} />
          <Button variant="ghost" title={t('settings.importBackup')} onPress={restore} style={{ flex: 1 }} />
        </Row>
      </Card>

      <Button
        variant="danger"
        title={t('settings.reset')}
        onPress={async () => {
          if (!(await confirm(t(signedIn ? 'settings.resetConfirmSynced' : 'settings.resetConfirm'), t('common.delete'), t('common.cancel')))) return;
          stopRest();
          resetAll();
          toast(t('settings.resetDone'));
          router.replace('/');
        }}
      />
      <Txt muted small style={{ textAlign: 'center', marginTop: space.lg }}>
        {t('settings.version', { v: Constants.expoConfig?.version ?? '' })}
      </Txt>
    </Screen>
  );
}
