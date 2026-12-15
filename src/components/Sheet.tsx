// A pop-up that slides up from the bottom: title and close button at the top, scrolling middle, buttons at the bottom.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, radius, space } from '@/theme';
import { IconButton } from './ui';

export function Sheet({ visible, title, onClose, children, footer, tall }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; tall?: boolean }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={st.backdrop}>
        <View style={[st.sheet, tall && { height: '92%' }, { paddingBottom: insets.bottom + space.md }]}>
          <View style={st.head}>
            <Text style={st.title} numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
            <IconButton icon="close" label={t('common.close')} onPress={onClose} />
          </View>
          <ScrollView style={{ flexGrow: tall ? 1 : 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.md }}>
            {children}
          </ScrollView>
          {footer && <View style={st.foot}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 640, maxHeight: '92%', backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg, paddingTop: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginBottom: space.sm },
  title: { color: colors.text, fontSize: font.title + 2, fontWeight: '800', flex: 1 },
  foot: { flexDirection: 'row', gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
