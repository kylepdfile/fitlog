// YOUR OWN FOOD: add a food that isn't in any database (e.g. a home-made meal), or change one.
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { MyFoodForm, type MyFoodDraft } from '@/components/MyFoodForm';
import { Button, Card, confirm, Screen, toast } from '@/components/ui';
import { defaultMeal, isMeal } from '@/food/meals';
import { useApp } from '@/store/useApp';
import { space } from '@/theme';

export default function MyFoodScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string; meal?: string }>();
  const meal = isMeal(params.meal) ? params.meal : defaultMeal();
  const existing = useApp(s => s.myFoods.find(f => f.id === params.id));
  const saveMyFood = useApp(s => s.saveMyFood);
  const deleteMyFood = useApp(s => s.deleteMyFood);
  const addFood = useApp(s => s.addFood);
  const mealName = t(`today.meals.${meal}`);

  const save = (food: MyFoodDraft | null, andAdd: boolean) => {
    if (!food) return;
    saveMyFood({ id: existing?.id, ...food });
    if (andAdd) {
      addFood({ name: food.name, kcal: food.kcal, protein: food.protein, meal });
      toast(t('food.added', { name: food.name, meal: mealName }));
      router.dismissTo('/');
    } else {
      toast(t('food.myFood.saved'));
      router.back();
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (await confirm(t('food.myFood.deleteAsk', { name: existing.name }), t('food.delete'), t('common.cancel'))) {
      deleteMyFood(existing.id);
      router.back();
    }
  };

  return (
    <Screen title={existing ? t('food.myFood.editTitle') : t('food.myFood.title')} back>
      <Card>
        <MyFoodForm
          start={existing}
          actions={read => (
            <>
              <Button title={t('food.myFood.saveAndAdd', { meal: mealName })} icon="add" onPress={() => save(read(), true)} style={{ marginBottom: space.sm }} />
              <Button variant="ghost" title={t('food.myFood.save')} onPress={() => save(read(), false)} />
            </>
          )}
        />
      </Card>
      {existing && <Button variant="danger" icon="delete" title={t('food.delete')} onPress={remove} />}
    </Screen>
  );
}
