// ADD A FOOD: search every food (or make your own), then say how much: grams, or pieces for things
// like eggs, with quick amounts. Used by "Make my own meals" and "Save a meal".
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { commonById } from '@/food/common';
import { useEnergy } from '@/lib/names';
import { countText, itemAmount, itemInfo, stepItem } from '@/plan/mealPlan';
import type { MealItem } from '@/store/types';
import { colors, font, radius, space } from '@/theme';
import { FoodSearch, type FoodChoice } from './FoodSearch';
import { Icon } from './Icon';
import { Button, IconButton, Txt } from './ui';

/** Quick amounts for a food: grams (or ml), or how many pieces / portions. */
function presets(it: MealItem): { label: string; g: number }[] {
  const { unit } = itemInfo(it);
  if (unit === 'portion') return [0.5, 1, 1.5, 2, 3].map(n => ({ label: countText(n), g: n }));
  const piece = commonById(it.food)?.g ?? 100;
  if (unit === 'piece') return [1, 2, 3, 4, 5].map(n => ({ label: String(n), g: n * piece }));
  return [50, 100, 150, 200, 250].map(g => ({ label: `${g} ${unit}`, g }));
}

/** Pick a food, then how much of it. `title` is what it's for, e.g. "Add to lunch". */
export function AddFood({ title, onAdd, onClose }: { title: string; onAdd: (it: MealItem, name: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const energy = useEnergy();
  const [picked, setPicked] = useState<FoodChoice | null>(null);
  const [item, setItem] = useState<MealItem | null>(null);
  const pick = (c: FoodChoice) => {
    setPicked(c);
    setItem(c.item);
  };
  const back = () => (picked ? setPicked(null) : onClose());
  const info = item ? itemInfo(item) : null;
  const byWeight = info?.unit === 'g' || info?.unit === 'ml';

  return (
    <Modal visible animationType="slide" transparent onRequestClose={back} statusBarTranslucent>
      <View style={st.backdrop}>
        <View style={[st.sheet, { paddingBottom: insets.bottom + space.md }]}>
          <View style={st.head}>
            {picked && <IconButton icon="back" label={t('common.back')} onPress={() => setPicked(null)} />}
            <Text style={st.title} numberOfLines={1} accessibilityRole="header">
              {picked ? picked.name : title}
            </Text>
            <IconButton icon="close" label={t('common.close')} onPress={onClose} />
          </View>
          {!picked || !item || !info ? (
            <FoodSearch onPick={pick} />
          ) : (
            <View style={{ gap: space.md }}>
              <Txt muted>{t('myMeals.howMuch')}</Txt>
              <View style={st.amountRow}>
                <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.less', { name: info.name })} onPress={() => setItem(stepItem(item, -1))} style={st.bigStep}>
                  <Icon name="remove" size={24} />
                </Pressable>
                {byWeight ? (
                  <View style={st.amountBox}>
                    <TextInput
                      value={String(Math.round(item.g))}
                      onChangeText={v => {
                        const n = Number(v.replace(/[^0-9]/g, ''));
                        setItem({ ...item, g: Math.min(5000, n) });
                      }}
                      keyboardType="number-pad"
                      selectTextOnFocus
                      accessibilityLabel={t('myMeals.howMuch')}
                      style={[st.amountInput, { width: 100 }]}
                    />
                    <Text style={st.amountUnit}>{info.unit}</Text>
                  </View>
                ) : (
                  <Text style={[st.amountInput, { minWidth: 120 }]}>{itemAmount(item)}</Text>
                )}
                <Pressable accessibilityRole="button" accessibilityLabel={t('mealEdit.more', { name: info.name })} onPress={() => setItem(stepItem(item, 1))} style={st.bigStep}>
                  <Icon name="add" size={24} />
                </Pressable>
              </View>
              <View style={st.presets}>
                {presets(item).map(p => {
                  const on = Math.abs(p.g - item.g) < 0.01;
                  return (
                    <Pressable key={p.label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setItem({ ...item, g: p.g })} style={[st.preset, on && st.presetOn]}>
                      <Text style={st.presetText}>{p.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={st.nums}>{t('mealEdit.kcalProtein', { food: energy.fmt(info.nums.kcal), g: Math.round(info.nums.protein) })}</Text>
              <Button
                title={title}
                disabled={!(item.g > 0)}
                onPress={() => onAdd(item, info.name)}
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  title: { color: colors.text, fontSize: font.title + 2, fontWeight: '800', flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 640, height: '94%', backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg, paddingTop: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginBottom: space.sm },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  bigStep: { width: 56, height: 56, borderRadius: radius.lg, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  amountBox: { flexDirection: 'row', alignItems: 'baseline', gap: 4, width: 150, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: colors.accent },
  amountInput: { color: colors.text, fontSize: 40, fontWeight: '800', textAlign: 'center', minWidth: 80, padding: 0 },
  amountUnit: { color: colors.text2, fontSize: font.title, fontWeight: '700' },
  presets: { flexDirection: 'row', gap: 6 },
  preset: { flex: 1, minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  presetOn: { borderColor: colors.accent },
  presetText: { color: colors.text, fontSize: font.small },
  nums: { color: colors.text, fontSize: font.body, fontWeight: '700', textAlign: 'center' },
});
