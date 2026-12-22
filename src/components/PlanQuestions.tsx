// The plan questions, shared by the welcome (everything in one go) and the Plans tab (one plan
// at a time): where you train, home gear, when, what you don't eat, foods, meals, how you eat.
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SOUTHERN_AFRICA } from '@/food/common';
import { FOOD_LIKES, MEAL_LIKES } from '@/plan/mealPlan';
import { foodAllowed, type WorkoutDraft } from '@/plan/onboarding';
import type { PlanPhoto } from '@/plan/photos';
import { weekdayName } from '@/plan/workoutPlan';
import type { EatPattern, FoodAvoid, FoodLike, HomeKit, MealLike, TrainLevel, TrainWhere } from '@/store/types';
import { colors, font, radius, space } from '@/theme';
import { Chips } from './Choice';
import { Icon } from './Icon';
import { PhotoCard, PhotoGrid, PhotoTile, planPageStyles, QTitle, Thumb } from './PlanPhotos';

function toggle<T>(list: T[], v: T) {
  return list.includes(v) ? list.filter(x => x !== v) : [...list, v];
}

const WHERE: { v: TrainWhere; photo: PlanPhoto }[] = [
  { v: 'gym', photo: 'gym' },
  { v: 'home', photo: 'home' },
  { v: 'outside', photo: 'outside' },
];
const KIT: { v: HomeKit; photo: PlanPhoto }[] = [
  { v: 'none', photo: 'bodyweight' },
  { v: 'dumbbells', photo: 'dumbbells' },
  { v: 'bands', photo: 'bands' },
  { v: 'kettlebell', photo: 'kettlebell' },
  { v: 'pullup', photo: 'pullup' },
  { v: 'bench', photo: 'bench' },
  { v: 'rope', photo: 'rope' },
  { v: 'cardio', photo: 'treadmill' },
];
const DIETS: FoodAvoid[] = ['vegetarian', 'halal'];
const LEAVE_OUT: FoodAvoid[] = ['noPork', 'noFish', 'noDairy'];
/** Leave-out choices a diet already covers: vegetarians eat no pork or fish, halal means no pork. */
const COVERED: Partial<Record<FoodAvoid, FoodAvoid[]>> = { vegetarian: ['noPork', 'noFish'], halal: ['noPork'] };
const PATTERNS: { v: EatPattern; photo: PlanPhoto }[] = [
  { v: 'three', photo: 'plate' },
  { v: 'snacks', photo: 'snack' },
  { v: 'five', photo: 'smallmeal' },
];

/** Gym, home, outside: big photo cards, tick all that fit. */
export function WhereCards({ where, onChange }: { where: TrainWhere[]; onChange: (v: TrainWhere[]) => void }) {
  const { t } = useTranslation();
  return (
    <>
      {WHERE.map(w => (
        <PhotoCard key={w.v} photo={w.photo} label={t(`planMaker.where.${w.v}`)} sub={t(`planMaker.whereHint.${w.v}`)} selected={where.includes(w.v)} onPress={() => onChange(toggle(where, w.v))} />
      ))}
    </>
  );
}

/** Equipment at home, as photo tiles. "Nothing, just me" and real equipment don't go together. */
export function KitGrid({ kit, onChange }: { kit: HomeKit[]; onChange: (v: HomeKit[]) => void }) {
  const { t } = useTranslation();
  return (
    <PhotoGrid cols={2}>
      {KIT.map(k => (
        <PhotoTile
          key={k.v}
          photo={k.photo}
          label={t(`planMaker.kit.${k.v}`)}
          selected={kit.includes(k.v)}
          onPress={() => onChange(k.v === 'none' ? (kit.includes('none') ? [] : ['none']) : toggle(kit.filter(v => v !== 'none'), k.v))}
        />
      ))}
    </PhotoGrid>
  );
}

/** Which days, how long each time, and how often you train now. */
export function WhenQuestions({ draft, onChange }: { draft: WorkoutDraft; onChange: (patch: Partial<WorkoutDraft>) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <QTitle>{t('planMaker.daysQ')}</QTitle>
      <View style={st.days}>
        {[0, 1, 2, 3, 4, 5, 6].map(d => {
          const on = draft.weekdays.includes(d);
          return (
            <Text
              key={d}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={weekdayName(d, 'long')}
              onPress={() => onChange({ weekdays: toggle(draft.weekdays, d).sort((p, q) => p - q) })}
              style={[st.day, on && st.dayOn]}>
              {weekdayName(d)}
            </Text>
          );
        })}
      </View>
      <Text style={planPageStyles.note}>{t('planMaker.daysCount', { count: draft.weekdays.length })}</Text>
      <QTitle>{t('planMaker.minutesQ')}</QTitle>
      <Chips<number>
        value={draft.minutes}
        onChange={v => onChange({ minutes: v })}
        options={[20, 30, 45].map(n => ({ value: n, label: t('planMaker.min', { n }) })).concat([{ value: 60, label: t('planMaker.hour') }])}
      />
      <QTitle>{t('planMaker.levelQ')}</QTitle>
      <View style={{ gap: space.sm }}>
        {(['new', 'some', 'often'] as TrainLevel[]).map(l => (
          <Chips<TrainLevel> key={l} value={draft.level} onChange={v => onChange({ level: v })} options={[{ value: l, label: t(`planMaker.level.${l}`) }]} />
        ))}
      </View>
    </>
  );
}

/** What you don't eat, as two clear questions: a diet you follow (vegetarian, halal) with a line
 *  saying what it leaves out, then anything else. Choices the picked diet already covers are hidden. */
export function AvoidQuestions({ avoid, onChange }: { avoid: FoodAvoid[]; onChange: (v: FoodAvoid[]) => void }) {
  const { t } = useTranslation();
  const diets = DIETS.filter(v => avoid.includes(v));
  const covered = new Set(diets.flatMap(d => COVERED[d] ?? []));
  const more = LEAVE_OUT.filter(v => !covered.has(v));
  const note = diets.includes('vegetarian') ? 'vegetarian' : diets.includes('halal') ? 'halal' : null;
  return (
    <>
      <QTitle>{t('planMaker.dietQ')}</QTitle>
      <View style={[st.chips, note ? { marginBottom: space.xs } : null]}>
        <Chip label={t('planMaker.dietNone')} on={!diets.length} onPress={() => onChange(avoid.filter(v => !DIETS.includes(v)))} />
        {DIETS.map(v => (
          <Chip key={v} label={t(`planMaker.avoid.${v}`)} on={avoid.includes(v)} onPress={() => onChange(toggle(avoid, v))} />
        ))}
      </View>
      {note ? <Text style={[planPageStyles.note, { marginBottom: space.md }]}>{t(`planMaker.dietNote.${note}`)}</Text> : null}
      <QTitle>{t('planMaker.avoidQ')}</QTitle>
      <View style={st.chips}>
        <Chip label={t('planMaker.avoidNone')} on={!more.some(v => avoid.includes(v))} onPress={() => onChange(avoid.filter(v => !LEAVE_OUT.includes(v)))} />
        {more.map(v => (
          <Chip key={v} label={t(`planMaker.avoid.${v}`)} on={avoid.includes(v)} onPress={() => onChange(toggle(avoid, v))} />
        ))}
      </View>
    </>
  );
}

/** Shown above the food questions: the meal plan is a starting point, not a cage. */
export function InControlNote() {
  const { t } = useTranslation();
  return (
    <View style={st.note}>
      <Icon name="edit" size={18} color={colors.text} />
      <Text style={st.noteText}>{t('planMaker.inControl')}</Text>
    </View>
  );
}

/** Foods you like, as photo tiles. Foods ruled out by what you don't eat aren't offered, and pap
 *  is an everyday food in southern Africa only (elsewhere it shows only if picked before). */
export function FoodGrid({ foods, avoid, region, onChange }: { foods: FoodLike[]; avoid: FoodAvoid[]; region?: string | null; onChange: (v: FoodLike[]) => void }) {
  const { t } = useTranslation();
  const shown = FOOD_LIKES.filter(f => foodAllowed(f.v, avoid) && (f.v !== 'pap' || !region || SOUTHERN_AFRICA.has(region) || foods.includes('pap')));
  return (
    <PhotoGrid cols={3}>
      {shown.map(f => (
        <PhotoTile key={f.v} photo={f.photo} height={100} label={t(`planMaker.foods.${f.v}`)} selected={foods.includes(f.v)} onPress={() => onChange(toggle(foods, f.v))} />
      ))}
    </PhotoGrid>
  );
}

/** Meals that sound good, as photo tiles. */
export function MealGrid({ meals, onChange }: { meals: MealLike[]; onChange: (v: MealLike[]) => void }) {
  const { t } = useTranslation();
  return (
    <PhotoGrid cols={3}>
      {MEAL_LIKES.map(m => (
        <PhotoTile key={m.v} photo={m.photo} height={112} label={t(`planMaker.mealLikes.${m.v}`)} selected={meals.includes(m.v)} onPress={() => onChange(toggle(meals, m.v))} />
      ))}
    </PhotoGrid>
  );
}

/** 3 meals, meals and snacks, or 5 small meals. */
export function PatternChoices({ pattern, onChange }: { pattern: EatPattern; onChange: (v: EatPattern) => void }) {
  const { t } = useTranslation();
  return (
    <>
      {PATTERNS.map(p => {
        const on = pattern === p.v;
        return (
          <Pressable
            key={p.v}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(p.v)}
            style={({ pressed }) => [st.option, on && st.optionOn, pressed && { opacity: 0.88 }]}>
            <Thumb photo={p.photo} size={52} rounded={12} />
            <View style={{ flex: 1 }}>
              <Text style={st.optionTitle}>{t(`planMaker.pattern.${p.v}`)}</Text>
              <Text style={st.muted}>{t(`planMaker.patternHint.${p.v}`)}</Text>
            </View>
            {on && <Icon name="check" size={22} color={colors.accent} />}
          </Pressable>
        );
      })}
    </>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={({ pressed }) => [st.chip, on && st.chipOn, pressed && { opacity: 0.85 }]}>
      <Text style={st.chipText}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  days: { flexDirection: 'row', gap: 5, marginBottom: space.xs },
  day: {
    flex: 1,
    textAlign: 'center',
    textAlignVertical: 'center',
    lineHeight: 44,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(15,17,21,0.5)',
    color: colors.text,
    fontWeight: '700',
    fontSize: font.small,
    overflow: 'hidden',
  },
  dayOn: { borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  chip: { minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(15,17,21,0.55)', justifyContent: 'center' },
  chipOn: { borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft },
  chipText: { color: colors.text, fontWeight: '600', fontSize: font.small + 1, textAlign: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.glassLine, backgroundColor: colors.glass, marginBottom: space.md },
  noteText: { flex: 1, color: colors.text, fontSize: font.small + 1, lineHeight: 20 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.glassLine, backgroundColor: colors.glass, marginBottom: space.sm },
  optionOn: { borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft },
  optionTitle: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  muted: { color: colors.text2, fontSize: font.small, lineHeight: 19 },
});
