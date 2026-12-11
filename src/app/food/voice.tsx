// SAY WHAT YOU ATE: talk (or type) a sentence like "two eggs and a coffee" and add all the foods at once.
// Free: the phone's own speech-to-text turns the voice into words, and FitLog matches the words to foods
// on the phone (your own foods, foods you logged before, then everyday foods).
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent, type ExpoSpeechRecognitionErrorCode } from 'expo-speech-recognition';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Card, CardTitle, Grow, IconButton, Input, Row, Screen, toast, Txt } from '@/components/ui';
import { defaultMeal, isMeal, recentFoods } from '@/food/meals';
import { understand, type Found } from '@/food/understand';
import { deviceLocale } from '@/i18n';
import { useEnergy } from '@/lib/names';
import { useApp } from '@/store/useApp';
import { colors, font, space } from '@/theme';

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The same food, but `count` portions instead of `f.count`. */
function withCount(f: Found, count: number): Found {
  const k = count / f.count;
  return {
    ...f,
    count,
    kcal: Math.round(f.kcal * k),
    protein: f.protein === undefined ? undefined : round1(f.protein * k),
    carbs: f.carbs === undefined ? undefined : round1(f.carbs * k),
    fat: f.fat === undefined ? undefined : round1(f.fat * k),
    amount: f.amount === undefined ? undefined : Math.round(f.amount * k),
  };
}

const speechLang = () => {
  const loc = deviceLocale();
  return loc.toLowerCase().startsWith('en') && loc.includes('-') ? loc : 'en-US';
};

export default function VoiceFood() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ meal?: string }>();
  const meal = isMeal(params.meal) ? params.meal : defaultMeal();
  const mealName = t(`today.meals.${meal}`);
  const myFoods = useApp(s => s.myFoods);
  const days = useApp(s => s.days);
  const addFoods = useApp(s => s.addFoods);
  const energy = useEnergy();
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [typed, setTyped] = useState('');
  const [items, setItems] = useState<Found[] | null>(null);
  const [missed, setMissed] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const handled = useRef(false); // the current sentence has been turned into foods
  const lastHeard = useRef('');

  const run = (text: string) => {
    handled.current = true;
    const r = understand(text, myFoods, recentFoods(days, 60));
    setHeard(text);
    setItems(r.found);
    setMissed(r.notFound);
  };

  const listen = async () => {
    setNote('');
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) return setNote(t('food.voice.notAvailable'));
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) return setNote(perm.canAskAgain ? t('food.voice.micNeeded') : t('food.voice.micBlocked'));
      handled.current = false;
      lastHeard.current = '';
      setHeard('');
      ExpoSpeechRecognitionModule.start({ lang: speechLang(), interimResults: true, continuous: false, addsPunctuation: true });
    } catch {
      setNote(t('food.voice.notAvailable'));
    }
  };
  const stop = () => ExpoSpeechRecognitionModule.stop();

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('result', e => {
    const text = e.results[0]?.transcript ?? '';
    lastHeard.current = text;
    setHeard(text);
    if (e.isFinal && text.trim()) run(text);
  });
  useSpeechRecognitionEvent('end', () => {
    setListening(false);
    if (!handled.current && lastHeard.current.trim()) run(lastHeard.current);
  });
  useSpeechRecognitionEvent('error', e => {
    setListening(false);
    const why: Partial<Record<ExpoSpeechRecognitionErrorCode, string>> = {
      'no-speech': t('food.voice.noSpeech'),
      'speech-timeout': t('food.voice.noSpeech'),
      'not-allowed': t('food.voice.micBlocked'),
      'service-not-allowed': t('food.voice.notAvailable'),
      'language-not-supported': t('food.voice.notAvailable'),
    };
    if (e.error !== 'aborted') setNote(why[e.error] ?? t('food.voice.failed'));
  });

  // Start listening as soon as the page opens; stop when leaving it.
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      void listen();
    }
  });
  useEffect(
    () => () => {
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // Nothing was listening.
      }
    },
    [],
  );

  const change = (i: number, up: boolean) =>
    setItems(list => {
      if (!list) return list;
      const f = list[i];
      const step = f.count < 1 || (!up && f.count <= 1) ? 0.5 : 1;
      const next = Math.max(0.5, f.count + (up ? step : -step));
      return list.map((x, j) => (j === i ? withCount(x, next) : x));
    });
  const remove = (i: number) => setItems(list => list?.filter((_, j) => j !== i) ?? null);

  const addAll = () => {
    if (!items?.length) return;
    addFoods(items.map(({ key: _k, said: _s, portion: _p, count: _c, ...food }) => ({ ...food, meal })));
    toast(t('food.voice.added', { count: items.length, meal: mealName }));
    router.dismissTo('/');
  };

  const total = items?.reduce((a, f) => a + f.kcal, 0) ?? 0;
  // "1 large egg" eaten 3 times reads "3 × large egg".
  const portionText = (f: Found) => (f.count === 1 ? f.portion : `${f.count} × ${f.portion.replace(/^1 /, '')}`);

  return (
    <Screen title={t('food.voice.title')} back>
      <Card style={{ alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={listening ? t('food.voice.stop') : t('food.voice.listen')}
          onPress={listening ? stop : listen}
          style={({ pressed }) => [st.mic, listening && st.micOn, pressed && { transform: [{ scale: 0.95 }] }]}>
          <Icon name={listening ? 'stop' : 'mic'} size={44} color={listening ? colors.accentInk : colors.accent} />
        </Pressable>
        <Txt bold style={{ fontSize: font.title, marginTop: space.md }}>
          {listening ? t('food.voice.listening') : t('food.voice.listen')}
        </Txt>
        {heard ? (
          <Txt style={st.heard}>“{heard}”</Txt>
        ) : (
          <Txt muted style={{ textAlign: 'center', marginTop: space.sm }}>
            {t('food.voice.intro')}
          </Txt>
        )}
        {note ? <Txt style={[st.heard, { color: colors.accent }]}>{note}</Txt> : null}
      </Card>

      {items !== null && (
        <Card>
          <CardTitle icon="food">{t('food.voice.found')}</CardTitle>
          {items.length === 0 && <Txt muted>{t('food.voice.foundNone')}</Txt>}
          {items.map((f, i) => (
            <View key={f.key} style={st.item}>
              <Grow>
                <Txt bold numberOfLines={1}>
                  {f.name}
                </Txt>
                <Txt muted small numberOfLines={1}>
                  {[portionText(f), energy.fmt(f.kcal)].filter(Boolean).join(' · ')}
                </Txt>
              </Grow>
              <IconButton icon="remove" label={t('food.voice.less', { name: f.name })} onPress={() => change(i, false)} size={20} />
              <IconButton icon="add" label={t('food.voice.more', { name: f.name })} onPress={() => change(i, true)} size={20} />
              <IconButton icon="close" label={t('food.voice.remove', { name: f.name })} onPress={() => remove(i)} color={colors.text2} size={20} />
            </View>
          ))}
          {missed.map(w => (
            <View key={w} style={{ marginTop: space.sm }}>
              <Txt muted small>
                {t('food.voice.notFound', { words: w })}
              </Txt>
              <Button
                small
                variant="ghost"
                icon="search"
                title={t('food.voice.searchIt', { q: w })}
                onPress={() => router.push({ pathname: '/food/search', params: { meal, q: w } })}
                style={{ marginTop: space.xs, alignSelf: 'flex-start' }}
              />
            </View>
          ))}
          {items.length > 0 && (
            <>
              <Row style={{ marginTop: space.md, marginBottom: space.md }}>
                <Grow>
                  <Txt muted>{t('food.voice.total')}</Txt>
                </Grow>
                <Txt bold>{energy.fmt(total)}</Txt>
              </Row>
              <Button icon="check" title={t('food.voice.addAll', { meal: mealName })} onPress={addAll} style={{ marginBottom: space.sm }} />
            </>
          )}
          <Button variant="ghost" icon="mic" title={t('food.voice.again')} onPress={listen} />
        </Card>
      )}

      <Card>
        <CardTitle icon="edit">{t('food.voice.orType')}</CardTitle>
        <Input
          value={typed}
          onChangeText={setTyped}
          placeholder={t('food.voice.typePlaceholder')}
          accessibilityLabel={t('food.voice.orType')}
          multiline
          style={{ minHeight: 64, textAlignVertical: 'top' }}
          returnKeyType="done"
          blurOnSubmit
          onSubmitEditing={() => typed.trim() && run(typed)}
        />
        <Button variant="ghost" icon="search" title={t('food.voice.find')} onPress={() => typed.trim() && run(typed)} style={{ marginTop: space.sm }} />
      </Card>

      <Txt muted small style={{ textAlign: 'center' }}>
        {t('food.voice.free')}
      </Txt>
    </Screen>
  );
}

const st = StyleSheet.create({
  mic: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3,
    borderColor: colors.accent,
    backgroundColor: 'rgba(255,122,61,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.sm,
  },
  micOn: { backgroundColor: colors.accent },
  heard: { textAlign: 'center', marginTop: space.sm, fontStyle: 'italic' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 56 },
});
