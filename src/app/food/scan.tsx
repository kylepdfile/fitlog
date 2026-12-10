// SCAN BARCODE: point the camera at a food's barcode to look it up.
// The camera picture is only used on the phone to read the barcode; nothing is recorded or sent.
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, IconButton, Input, Row, Screen, Txt } from '@/components/ui';
import { defaultMeal, isMeal } from '@/food/meals';
import { colors, radius, space } from '@/theme';

// Food packs use these barcode kinds (EAN = most of the world incl. South Africa; UPC = USA/Canada).
const FOOD_BARCODES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

/** Type the numbers under the barcode instead (no camera, or a barcode that won't scan). */
function TypeBarcode({ onLookUp }: { onLookUp: (code: string) => void }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const go = () => {
    const c = code.replace(/\D/g, '');
    if (c.length >= 6) onLookUp(c);
  };
  return (
    <Row>
      <View style={{ flex: 1 }}>
        <Input
          value={code}
          onChangeText={v => setCode(v.replace(/[^0-9]/g, ''))}
          placeholder={t('food.typeBarcode')}
          accessibilityLabel={t('food.typeBarcode')}
          keyboardType="number-pad"
          inputMode="numeric"
          returnKeyType="search"
          onSubmitEditing={go}
        />
      </View>
      <Button title={t('food.lookUp')} onPress={go} />
    </Row>
  );
}

export default function Scan() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ meal?: string }>();
  const meal = isMeal(params.meal) ? params.meal : defaultMeal();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const handled = useRef(false);

  const lookUp = (code: string) => {
    if (handled.current) return;
    handled.current = true;
    router.replace({ pathname: '/food/product', params: { code, meal } });
  };

  const onScanned = (r: BarcodeScanningResult) => {
    if (handled.current || !r.data) return;
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    lookUp(r.data);
  };

  // No permission yet, or no camera: explain, and offer typing the barcode instead.
  if (!permission || !permission.granted || cameraFailed) {
    return (
      <Screen title={t('food.scan')} back>
        <Card>
          {cameraFailed ? (
            <Txt style={{ marginBottom: space.md }}>{t('food.noCamera')}</Txt>
          ) : !permission ? null : permission.canAskAgain ? (
            <>
              <Txt style={{ marginBottom: space.md }}>{t('food.cameraNeeded')}</Txt>
              <Button icon="barcode" title={t('food.allowCamera')} onPress={requestPermission} style={{ marginBottom: space.md }} />
            </>
          ) : (
            <Txt style={{ marginBottom: space.md }}>{t('food.cameraBlocked')}</Txt>
          )}
          <TypeBarcode onLookUp={lookUp} />
        </Card>
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: [...FOOD_BARCODES] }}
        onBarcodeScanned={onScanned}
        onMountError={() => setCameraFailed(true)}
      />
      {/* Darkened edges with a clear window where the barcode should go */}
      <View pointerEvents="none" style={st.overlay}>
        <View style={st.shade} />
        <View style={{ flexDirection: 'row' }}>
          <View style={st.shade} />
          <View style={st.window} />
          <View style={st.shade} />
        </View>
        <View style={st.shade} />
      </View>
      <View style={[st.top, { paddingTop: insets.top + space.sm }]}>
        <IconButton icon="close" label={t('common.close')} color="#fff" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ flex: 1 }} />
        {Platform.OS !== 'web' && (
          <IconButton icon="torch" label={torch ? t('food.torchOff') : t('food.torchOn')} color={torch ? colors.accent : '#fff'} onPress={() => setTorch(v => !v)} />
        )}
      </View>
      <View style={[st.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        <Txt style={{ color: '#fff', textAlign: 'center', marginBottom: space.md }}>{t('food.scanHint')}</Txt>
        <TypeBarcode onLookUp={lookUp} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill },
  shade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  window: {
    width: '80%',
    maxWidth: 360,
    aspectRatio: 1.8,
    borderRadius: radius.lg,
    borderWidth: 3,
    borderColor: colors.accent,
  },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, paddingTop: space.lg, backgroundColor: 'rgba(0,0,0,0.6)' },
});
