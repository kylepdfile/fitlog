// HOME SCREEN WIDGETS: switch on the widgets you want on your home screen, and switch off the ones you don't (Android).
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

import { Icon } from '@/components/Icon';
import { Toggle } from '@/components/ReminderControls';
import { Button, Card, CardTitle, Divider, Grow, Row, Screen, toast, Txt } from '@/components/ui';
import { photoFor, photoSetFor } from '@/look/backgrounds';
import { colors, font, radius, space } from '@/theme';
import { useNow } from '@/timers/useTimers';
import { addToHomeScreen, allowInSettings, canHaveWidgets, isXiaomi, takeOffHomeScreen, useWidgetsOnHome } from '@/widgets/homeScreen';
import { WIDGET_NAMES, type WidgetName } from '@/widgets/Widgets';

/** The same pictures the phone shows in its own widget list, small enough to fit the tile. */
const PICTURES: Record<WidgetName, { source: number; width: number; height: number }> = {
  Today: { source: require('../../assets/widgets/today.png'), width: 104, height: 49 },
  Workout: { source: require('../../assets/widgets/workout.png'), width: 62, height: 62 },
  Water: { source: require('../../assets/widgets/water.png'), width: 104, height: 46 },
  NextMeal: { source: require('../../assets/widgets/meal.png'), width: 104, height: 46 },
};

export default function WidgetsScreen() {
  const { t } = useTranslation();
  const now = useNow(true, 60_000);
  const { on, refresh } = useWidgetsOnHome();
  const small = useWindowDimensions().width < 380 ? 0.72 : 1; // smaller pictures on small phones, so the names fit
  // The switch that is moving right now (the phone needs a moment, or is showing its pop-up).
  const [moving, setMoving] = useState<{ name: WidgetName; want: boolean } | null>(null);
  // The widget the phone didn't add or remove by itself, so we explain what to do.
  const [stuck, setStuck] = useState<{ name: WidgetName; want: boolean } | null>(null);
  const page = useRef<KeyboardAwareScrollViewRef>(null);
  const nameOf = (name: WidgetName) => t(`homeWidgets.name.${name}`);

  const flip = async (name: WidgetName, want: boolean) => {
    if (moving) return;
    setMoving({ name, want });
    setStuck(null);
    const how = want ? await addToHomeScreen(name) : (await takeOffHomeScreen(name)) ? 'removed' : 'help';
    await refresh();
    setMoving(null);
    if (how === 'added') toast(t('homeWidgets.added', { name: nameOf(name) }));
    if (how === 'removed') toast(t('homeWidgets.removed', { name: nameOf(name) }));
    // A Xiaomi has no pop-up with a Cancel button, so there "not added" always means "not allowed".
    if (how === 'help' || (how === 'cancelled' && isXiaomi)) setStuck({ name, want });
    else if (how === 'cancelled') setTimeout(() => void refresh(), 3000); // a very slow phone may still add it
  };

  // Opens the phone's settings, and tries again as soon as you're back. Only the last tap on the button counts.
  const taps = useRef(0);
  const allow = async (name: WidgetName) => {
    const mine = ++taps.current;
    await allowInSettings();
    if (mine === taps.current) await flip(name, true);
  };

  // While the help shows, keep looking: it goes away by itself once the widget is added or removed.
  if (stuck && on && on[stuck.name] === stuck.want) setStuck(null);
  const watching = !!stuck;
  useEffect(() => {
    if (!watching) return;
    const timer = setInterval(() => void refresh(), 2000);
    return () => clearInterval(timer);
  }, [watching, refresh]);

  if (!canHaveWidgets) {
    return (
      <Screen title={t('homeWidgets.title')} back>
        <Card>
          <Txt muted>{t('homeWidgets.androidOnly')}</Txt>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title={t('homeWidgets.title')} back scroll={page}>
      <Card>
        <Txt style={{ marginBottom: space.lg }}>{t('homeWidgets.intro')}</Txt>
        {WIDGET_NAMES.map((name, i) => (
          <View key={name}>
            {i > 0 && (
              <View style={{ marginVertical: space.xs }}>
                <Divider />
              </View>
            )}
            <Row gap={space.md}>
              <View style={[st.tile, { width: 116 * small, height: 76 * small }]}>
                <Image source={photoFor(photoSetFor(new Date(now).getHours()), now)} style={StyleSheet.absoluteFill} contentFit="cover" />
                <Image source={PICTURES[name].source} style={{ width: PICTURES[name].width * small, height: PICTURES[name].height * small }} contentFit="contain" />
              </View>
              <Grow>
                <Txt bold>{nameOf(name)}</Txt>
                <Txt muted small style={{ marginTop: 2 }}>
                  {t(`homeWidgets.about.${name}`)}
                </Txt>
              </Grow>
              {on && <Toggle label={nameOf(name)} value={moving?.name === name ? moving.want : on[name]} onChange={want => void flip(name, want)} />}
            </Row>
          </View>
        ))}
      </Card>

      {stuck && (
        // Below the list, so on a small phone it can be off the screen: scroll to it.
        <View onLayout={() => page.current?.scrollToEnd({ animated: true })}>
          {stuck.want && isXiaomi ? (
            <Card>
              <CardTitle icon="info">{t('homeWidgets.allow')}</CardTitle>
              <Txt small>{t('homeWidgets.allowWhy')}</Txt>
              <View style={{ gap: space.sm, marginVertical: space.md }}>
                {(['allowStep1', 'allowStep2', 'allowStep3'] as const).map((step, i) => (
                  <View key={step} style={st.step}>
                    <View style={st.num}>
                      <Text style={st.numText}>{i + 1}</Text>
                    </View>
                    <Txt small style={{ flex: 1 }}>
                      {t(`homeWidgets.${step}`, { name: nameOf(stuck.name) })}
                    </Txt>
                  </View>
                ))}
              </View>
              <Row>
                <Button small icon="settings" title={t('homeWidgets.openSettings')} onPress={() => void allow(stuck.name)} />
              </Row>
              <Txt muted small style={{ marginTop: space.md }}>
                {t('homeWidgets.allowByHand')}
              </Txt>
            </Card>
          ) : (
            <Card>
              <CardTitle icon="info">{t(stuck.want ? 'homeWidgets.addByHand' : 'homeWidgets.removeByHand', { name: nameOf(stuck.name) })}</CardTitle>
              <Txt small>{t(stuck.want ? 'homeWidgets.addHow' : 'homeWidgets.removeHow')}</Txt>
            </Card>
          )}
        </View>
      )}

      <Card style={st.move}>
        <Icon name="touch" size={20} color={colors.brand} />
        <Grow>
          <Txt muted small>
            {t('homeWidgets.move')}
          </Txt>
        </Grow>
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  tile: { borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accent, fontWeight: '800', fontSize: font.small },
  move: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
});
