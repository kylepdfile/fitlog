// Pop-up list for choosing an exercise: search, filter by muscle group, or create your own. The (i) next to an
// exercise shows its "How to do it" guide right here in the pop-up, with a button to add it.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hasGuide } from '@/guides';
import { useExName } from '@/lib/names';
import { MUSCLE_GROUPS } from '@/store/library';
import type { ExerciseKind, MuscleGroup } from '@/store/types';
import { allExercises, findExercise, useApp } from '@/store/useApp';
import { colors, font, radius, space } from '@/theme';
import { GuideBody } from './GuideBody';
import { Button, IconButton, Input, Segmented, Tag } from './ui';

export function ExercisePicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const exName = useExName();
  const custom = useApp(s => s.customExercises);
  const addCustom = useApp(s => s.addCustomExercise);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<MuscleGroup | 'all'>('all');
  const [newGroup, setNewGroup] = useState<MuscleGroup>('chest');
  const [newKind, setNewKind] = useState<ExerciseKind>('weight');
  const [peek, setPeek] = useState<string[]>([]); // guides open in the pop-up (last = shown); Back goes one step

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return allExercises(custom)
      .filter(e => group === 'all' || e.group === group)
      .filter(e => !term || exName(e).toLowerCase().includes(term) || t(`groups.${e.group}`).toLowerCase().includes(term))
      .sort((a, b) => exName(a).localeCompare(exName(b)));
  }, [custom, q, group, exName, t]);

  const term = q.trim();
  const exact = allExercises(custom).some(e => exName(e).toLowerCase() === term.toLowerCase());

  const close = () => {
    setQ('');
    setGroup('all');
    setPeek([]);
    onClose();
  };
  const shown = peek[peek.length - 1];
  const pick = (id: string) => {
    close();
    onPick(id);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={() => (shown ? setPeek(p => p.slice(0, -1)) : close())}>
      <View style={st.backdrop}>
        <View style={[st.sheet, { paddingBottom: insets.bottom + space.md }]}>
          {shown ? (
            <>
              <View style={st.head}>
                <IconButton icon="back" label={t('common.back')} onPress={() => setPeek(p => p.slice(0, -1))} />
                <Text style={st.title} numberOfLines={1}>
                  {exName(findExercise(shown, custom))}
                </Text>
                <IconButton icon="close" label={t('common.close')} onPress={close} />
              </View>
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space.md }}>
                <GuideBody exerciseId={shown} onOpen={id => setPeek(p => [...p, id])} />
              </ScrollView>
              <Button icon="add" title={t('guide.addThis')} onPress={() => pick(shown)} style={{ marginTop: space.sm }} />
            </>
          ) : (
          <>
          <View style={st.head}>
            <Text style={st.title}>{t('picker.title')}</Text>
            <IconButton icon="close" label={t('common.close')} onPress={close} />
          </View>
          <Input value={q} onChangeText={setQ} placeholder={t('picker.search')} accessibilityLabel={t('common.search')} autoCorrect={false} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginVertical: space.sm }} contentContainerStyle={{ gap: space.sm }}>
            {(['all', ...MUSCLE_GROUPS] as const).map(g => (
              <Pressable key={g} accessibilityRole="button" accessibilityState={{ selected: g === group }} onPress={() => setGroup(g)} style={[st.chip, g === group && st.chipOn]}>
                <Text style={[st.chipText, g === group && { color: colors.accentInk, fontWeight: '700' }]}>{g === 'all' ? t('picker.all') : t(`groups.${g}`)}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {term !== '' && !exact && (
            <View style={st.create}>
              <Text style={st.createTitle}>{t('picker.createNamed', { name: term })}</Text>
              <Text style={st.label}>{t('picker.kind')}</Text>
              <Segmented<ExerciseKind>
                value={newKind}
                onChange={setNewKind}
                options={(['weight', 'bodyweight', 'time', 'cardio'] as const).map(k => ({ value: k, label: t(`picker.kinds.${k}`) }))}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: space.sm }} contentContainerStyle={{ gap: space.sm }}>
                {MUSCLE_GROUPS.map(g => (
                  <Pressable key={g} accessibilityRole="button" accessibilityState={{ selected: g === newGroup }} onPress={() => setNewGroup(g)} style={[st.chip, g === newGroup && st.chipOn]}>
                    <Text style={[st.chipText, g === newGroup && { color: colors.accentInk, fontWeight: '700' }]}>{t(`groups.${g}`)}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Button
                small
                title={t('common.create')}
                onPress={() => pick(addCustom({ name: term, group: newGroup, kind: newKind, equipment: 'none' }))}
              />
            </View>
          )}

          <FlatList
            data={list}
            keyExtractor={e => e.id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={st.empty}>{t('picker.noMatch')}</Text>}
            renderItem={({ item }) => (
              <View style={st.itemRow}>
                <Pressable accessibilityRole="button" onPress={() => pick(item.id)} style={({ pressed }) => [st.item, pressed && { backgroundColor: colors.surface2 }]}>
                  <Text style={st.itemText} numberOfLines={1}>
                    {exName(item)}
                  </Text>
                  <Tag>{t(`groups.${item.group}`)}</Tag>
                </Pressable>
                {hasGuide(item.id) && <IconButton icon="info" size={20} color={colors.text2} label={t('guide.howToFor', { name: exName(item) })} onPress={() => setPeek([item.id])} />}
              </View>
            )}
          />
          </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 640, height: '88%', backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: space.sm },
  title: { color: colors.text, fontSize: font.title + 2, fontWeight: '800', flex: 1 },
  chip: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.text2, fontSize: font.small + 1 },
  create: { backgroundColor: colors.surface2, borderRadius: radius.md, padding: space.md, marginBottom: space.sm },
  createTitle: { color: colors.text, fontWeight: '700', marginBottom: space.sm, fontSize: font.body },
  label: { color: colors.text2, fontSize: font.small, marginBottom: space.xs },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  item: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingVertical: space.xs, paddingHorizontal: space.xs, borderRadius: radius.sm },
  itemText: { color: colors.text, fontSize: font.body, flex: 1 },
  empty: { color: colors.text2, textAlign: 'center', padding: space.lg },
});
