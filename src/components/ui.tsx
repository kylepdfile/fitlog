// Shared building blocks: screens, cards, text, buttons, inputs, meters and pop-up messages.
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode, type Ref } from 'react';
import {
  Alert,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { PhotoBackground } from '@/look/backgrounds';
import { colors, font, maxWidth, photoTextShadow, radius, space } from '@/theme';
import { useTimers } from '@/timers/useTimers';
import { Icon, type IconName } from './Icon';

// ---------- Screen ----------
export function Screen({
  title,
  right,
  back,
  children,
  bottomPad = 0,
  gym,
  scroll,
}: {
  title: string;
  right?: ReactNode;
  back?: boolean;
  children: ReactNode;
  bottomPad?: number;
  gym?: boolean; // show a gym photo behind the page instead of the time-of-day photo
  scroll?: Ref<KeyboardAwareScrollViewRef>; // lets the page itself scroll, for example to a message that just appeared
}) {
  const insets = useSafeAreaInsets();
  const resting = useTimers(s => s.rest.endAt > 0);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <PhotoBackground gym={gym} />
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <View style={styles.headerInner}>
          {back && <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
          <Text style={styles.h1} accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
          {right}
        </View>
      </View>
      {/* Scrolls the box you're typing in above the keyboard. */}
      <KeyboardAwareScrollView
        ref={scroll}
        bottomOffset={space.xl}
        contentContainerStyle={[styles.scroll, { paddingBottom: space.xxl + bottomPad + (resting ? 130 : 0) }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <View style={styles.content}>{children}</View>
      </KeyboardAwareScrollView>
    </View>
  );
}

// ---------- Text ----------
type TxtProps = { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; small?: boolean; bold?: boolean; numberOfLines?: number };
export function Txt({ children, style, muted, small, bold, numberOfLines }: TxtProps) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[styles.txt, muted && { color: colors.text2 }, small && { fontSize: font.small }, bold && { fontWeight: '700' }, style]}>
      {children}
    </Text>
  );
}
export function Big({ value, of }: { value: string; of?: string }) {
  return (
    <Text style={styles.txt}>
      <Text style={styles.big}>{value}</Text>
      {of ? <Text style={{ color: colors.text2 }}> {of}</Text> : null}
    </Text>
  );
}
export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.section}>{children}</Text>;
}

// ---------- Card ----------
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}
export function CardTitle({ icon, children, right }: { icon?: IconName; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={[styles.row, { marginBottom: space.md }]}>
      {icon && <Icon name={icon} size={20} color={colors.brand} />}
      <Text style={styles.h2} numberOfLines={1}>
        {children}
      </Text>
      {right}
    </View>
  );
}

// ---------- Layout ----------
export function Row({ children, gap = space.sm, style, wrap }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[styles.row, { gap }, wrap && { flexWrap: 'wrap' }, style]}>{children}</View>;
}
export function Grow({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, minWidth: 0 }}>{children}</View>;
}
export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: space.sm }} />;
}

// ---------- Buttons ----------
type BtnProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  small?: boolean;
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  label?: string; // accessibility label when the title isn't clear enough
};
export function Button({ title, onPress, variant = 'primary', small, icon, disabled, style, label }: BtnProps) {
  const fg = variant === 'primary' ? colors.accentInk : variant === 'danger' ? colors.critical : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        variant === 'ghost' && { backgroundColor: colors.surface2 },
        variant === 'danger' && { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.line },
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
        style,
      ]}>
      {icon && <Icon name={icon} size={small ? 16 : 18} color={fg} />}
      {title ? (
        <Text style={[styles.btnText, small && { fontSize: font.small + 1 }, { color: fg }]} numberOfLines={1}>
          {title}
        </Text>
      ) : null}
    </Pressable>
  );
}
export function IconButton({ icon, label, onPress, color = colors.text, size = 22 }: { icon: IconName; label: string; onPress: () => void; color?: string; size?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: colors.surface2 }]}>
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

// ---------- Inputs ----------
export const Input = ({ style, ...props }: TextInputProps & { style?: StyleProp<TextStyle> }) => (
  <TextInput placeholderTextColor={colors.text2} style={[styles.input, style]} {...props} />
);

function parse(t: string) {
  const n = Number(t.trim().replace(',', '.'));
  return t.trim() === '' || !Number.isFinite(n) || n < 0 ? undefined : n;
}

/** Digits plus at most one decimal mark ("." or ","). */
function cleanDecimal(t: string) {
  const only = t.replace(/[^0-9.,]/g, '');
  const i = only.search(/[.,]/);
  return i < 0 ? only : only.slice(0, i + 1) + only.slice(i + 1).replace(/[.,]/g, '');
}

/** A number box that keeps what you type while typing and reports numbers (or undefined when empty). */
export function NumberInput({
  value,
  onChange,
  decimal,
  style,
  onBlur,
  ...rest
}: Omit<TextInputProps, 'value' | 'onChange' | 'onChangeText'> & { value: number | undefined; onChange: (v: number | undefined) => void; decimal?: boolean; style?: StyleProp<TextStyle> }) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  // When the saved value changes from outside (not by typing here), show the new value.
  // `shown` only follows the saved value, so a number that isn't accepted (e.g. the "8" while
  // typing "8000" into a goal with a minimum) doesn't make the box jump back mid-typing.
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    if (value !== parse(text)) setText(value === undefined ? '' : String(value));
  }
  return (
    <Input
      {...rest}
      onBlur={e => {
        // Leaving the box with a number that wasn't accepted: show the saved one again.
        if (parse(text) !== value) setText(value === undefined ? '' : String(value));
        onBlur?.(e);
      }}
      value={text}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      inputMode={decimal ? 'decimal' : 'numeric'}
      onChangeText={raw => {
        // Many phone keyboards show "-" and "." even on number pads: keep only what makes sense.
        const t = decimal ? cleanDecimal(raw) : raw.replace(/[^0-9]/g, '');
        setText(t);
        onChange(parse(t));
      }}
      style={style}
    />
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ marginBottom: space.md, flex: 1, minWidth: 130 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

export function Segmented<T extends string>({ value, options, onChange, style }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.seg, style]} accessibilityRole="tablist">
      {options.map(o => (
        <Pressable
          key={o.value}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.value === value }}
          onPress={() => onChange(o.value)}
          style={[styles.segBtn, o.value === value && styles.segOn]}>
          <Text
            style={[styles.segText, o.value === value && { color: colors.text, fontWeight: '700' }]}
            numberOfLines={1}
            // Shrink long labels (e.g. "Breakfast" with large phone text) instead of cutting them off.
            adjustsFontSizeToFit
            minimumFontScale={0.7}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Tag({ children, accent }: { children: ReactNode; accent?: boolean }) {
  return (
    <View style={[styles.tag, accent && { backgroundColor: colors.accentSoft }]}>
      <Text style={[styles.tagText, accent && { color: colors.accent }]}>{children}</Text>
    </View>
  );
}

export function Meter({ value, goal }: { value: number; goal: number }) {
  const pct = goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  const done = goal > 0 && value >= goal;
  return (
    <View
      style={styles.meter}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
      <View style={[styles.meterFill, { width: `${pct}%`, backgroundColor: done ? colors.good : colors.series }]} />
    </View>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <Text style={styles.empty}>{children}</Text>;
}

// ---------- Toast (short pop-up message) ----------
const useToast = create<{ msg: string; n: number; show: (m: string) => void }>(set => ({
  msg: '',
  n: 0,
  show: m => set(s => ({ msg: m, n: s.n + 1 })),
}));
export const toast = (m: string) => useToast.getState().show(m);

export function ToastHost() {
  const { msg, n } = useToast();
  const insets = useSafeAreaInsets();
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!n) return;
    anim.setValue(0);
    const a = Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: Platform.OS !== 'web' }),
      Animated.delay(2400),
      Animated.timing(anim, { toValue: 0, duration: 250, useNativeDriver: Platform.OS !== 'web' }),
    ]);
    a.start();
    return () => a.stop();
  }, [n, anim]);
  if (!n) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        { top: insets.top + space.md, opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] },
      ]}>
      <Text style={styles.txt}>{msg}</Text>
    </Animated.View>
  );
}

/** Yes / no question that works on phones and in the browser. */
export function confirm(message: string, yes = 'OK', no = 'Cancel'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message));
  return new Promise(resolve =>
    Alert.alert('', message, [
      { text: no, style: 'cancel', onPress: () => resolve(false) },
      { text: yes, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
}

export const styles = StyleSheet.create({
  header: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  headerInner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, width: '100%', maxWidth, alignSelf: 'center', minHeight: 44 },
  h1: { color: colors.text, fontSize: font.h1, fontWeight: '800', flex: 1, ...photoTextShadow },
  h2: { color: colors.text, fontSize: font.title, fontWeight: '700', flex: 1 },
  scroll: { paddingHorizontal: space.lg, paddingTop: space.xs },
  content: { width: '100%', maxWidth, alignSelf: 'center' },
  txt: { color: colors.text, fontSize: font.body },
  big: { color: colors.text, fontSize: font.big, fontWeight: '700' },
  section: { color: colors.onPhoto, fontSize: font.small - 1, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: space.lg, marginBottom: space.sm, marginLeft: space.xs, ...photoTextShadow },
  card: { backgroundColor: colors.glass, borderColor: colors.glassLine, borderWidth: 1, borderRadius: radius.xl, padding: space.lg, marginBottom: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  btn: { minHeight: 46, paddingHorizontal: space.lg, borderRadius: radius.md, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  btnSmall: { minHeight: 38, paddingHorizontal: space.md, borderRadius: radius.sm },
  btnText: { fontSize: font.body, fontWeight: '700' },
  iconBtn: { width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 46, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, color: colors.text, fontSize: font.body },
  fieldLabel: { color: colors.text2, fontSize: font.small, marginBottom: space.xs },
  seg: { flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: radius.md, padding: 4, marginBottom: space.md },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  segOn: { backgroundColor: colors.surface },
  segText: { color: colors.text2, fontSize: font.body },
  tag: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  tagText: { color: colors.text2, fontSize: font.small - 1 },
  meter: { height: 8, borderRadius: radius.pill, backgroundColor: colors.meterTrack, overflow: 'hidden', marginVertical: space.md },
  meterFill: { height: '100%', borderRadius: radius.pill },
  empty: { color: colors.text2, textAlign: 'center', paddingVertical: space.lg, paddingHorizontal: space.sm },
  toast: { position: 'absolute', alignSelf: 'center', maxWidth: 520, marginHorizontal: space.lg, backgroundColor: colors.surface2, borderColor: colors.line, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md, zIndex: 100 },
});
