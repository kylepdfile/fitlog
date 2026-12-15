// PROGRESS PHOTO: take a before/after photo. Your last photo of the same pose shows see-through on top,
// so you can stand the same way each time. Photos stay on this phone only.
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, IconButton, Screen, toast, Txt } from '@/components/ui';
import { POSES, usePhotos, type Pose } from '@/photos/usePhotos';
import { colors, font, space } from '@/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/progress'));

export default function PhotoScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { pose: asked } = useLocalSearchParams<{ pose?: string }>();
  const pose: Pose = POSES.includes(asked as Pose) ? (asked as Pose) : 'front';
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('front');
  const [selfTimer, setSelfTimer] = useState(false);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const cam = useRef<CameraView>(null);
  const add = usePhotos(s => s.add);
  const last = usePhotos(s => s.photos.filter(p => p.pose === pose).at(-1));

  const shoot = async () => {
    if (!cam.current || busy) return;
    setBusy(true);
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.7 });
      if (pic?.uri) {
        await add(pose, pic.uri);
        toast(t('photos.camera.saved'));
        close();
      }
    } catch {
      setBusy(false);
    }
  };

  // The 5-second timer counts down, then takes the photo.
  const ticking = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => {
    if (ticking.current) clearInterval(ticking.current);
  }, []);
  const startTimer = () => {
    let n = 5;
    setCount(n);
    ticking.current = setInterval(() => {
      n -= 1;
      setCount(n);
      if (n <= 0) {
        if (ticking.current) clearInterval(ticking.current);
        ticking.current = null;
        void shoot();
      }
    }, 1000);
  };

  if (!permission || !permission.granted) {
    return (
      <Screen title={t('photos.camera.title', { pose: t(`photos.pose.${pose}`) })} back>
        <Card>
          <Txt style={{ marginBottom: space.md }}>{t('photos.camera.need')}</Txt>
          {permission?.canAskAgain !== false && <Button icon="camera" title={t('photos.camera.allow')} onPress={requestPermission} />}
        </Card>
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView ref={cam} style={StyleSheet.absoluteFill} facing={facing} mirror={facing === 'front'} />
      {last && <Image source={{ uri: last.uri }} style={[StyleSheet.absoluteFill, { opacity: 0.3 }]} contentFit="cover" pointerEvents="none" />}
      <View style={[st.top, { paddingTop: insets.top + space.sm }]}>
        <IconButton icon="close" label={t('photos.camera.close')} color="#fff" onPress={close} />
        <Text style={st.title}>{t('photos.camera.title', { pose: t(`photos.pose.${pose}`) })}</Text>
        <IconButton icon="flipCamera" label={t('photos.camera.flip')} color="#fff" onPress={() => setFacing(f => (f === 'front' ? 'back' : 'front'))} />
      </View>
      {count > 0 && (
        <View style={st.countWrap} pointerEvents="none">
          <Text style={st.count}>{count}</Text>
        </View>
      )}
      <View style={[st.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        <Text style={st.hint}>{t('photos.camera.hint')}</Text>
        <View style={st.controls}>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: selfTimer }} onPress={() => setSelfTimer(v => !v)} style={[st.timer, selfTimer && st.timerOn]}>
            <Text style={[st.timerText, selfTimer && { color: colors.accentInk }]}>{selfTimer ? t('photos.camera.timerOn') : t('photos.camera.timer')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('photos.camera.shoot')}
            disabled={busy || count > 0}
            onPress={() => (selfTimer ? startTimer() : void shoot())}
            style={({ pressed }) => [st.shutter, (pressed || busy) && { opacity: 0.6 }]}>
            <View style={st.shutterIn} />
          </Pressable>
          <View style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, gap: space.sm },
  title: { flex: 1, color: '#fff', fontSize: font.title, fontWeight: '800', textAlign: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, paddingTop: space.md, backgroundColor: 'rgba(0,0,0,0.55)' },
  hint: { color: '#fff', fontSize: font.small, textAlign: 'center', marginBottom: space.md },
  controls: { flexDirection: 'row', alignItems: 'center' },
  timer: { flex: 1, alignSelf: 'center', minHeight: 40, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center', marginRight: space.lg, paddingHorizontal: space.sm },
  timerOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  timerText: { color: '#fff', fontWeight: '700', fontSize: font.small },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterIn: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
  countWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  count: { color: '#fff', fontSize: 120, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 12 },
});
