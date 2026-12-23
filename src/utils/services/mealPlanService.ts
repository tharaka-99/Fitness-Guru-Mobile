import api from '@utils/http/request';
import { resolveMealItemNutrition } from '@utils/mealNutritionUtils';
import {
  CreateMealPlanDto,
  MealItem,
  MealPlan,
  MealPlanNutrition,
} from '@utils/types/mealPlanTypes';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

/**
 * Calculates nutritional breakdown for a meal plan following Fitness Guru Calorie Bar Logic:
 * Step 1: Resolve each item's serving unit (gramEquivalent) and effective grams, then scale
 *   macronutrients and calories using `unitAmount` (default 100 g):
 *   Multiplier = (Count * Gram Equivalent) / Unit Amount
 *   Item Calories = calPerUnit * Multiplier (falling back to 4/9/4 macro sum if calPerUnit <= 0)
 * Step 2: Convert total macronutrients to macro calories for the macro distribution bar:
 *   Carbs Calories = Total Carbs (g) * 4
 *   Fats Calories = Total Fats (g) * 9
 *   Protein Calories = Total Protein (g) * 4
 * Step 3: Divide the calorie bar across macro calorie shares:
 *   Carbs % = (Carbs Calories / Macro Calories) * 100
 *   Fats % = (Fats Calories / Macro Calories) * 100
 *   Protein % = (Protein Calories / Macro Calories) * 100
 */
export const calculateMealItemsNutrition = (
  items?: MealItem[] | null
): MealPlanNutrition => {
  if (!items) {
    return {
      totalCalories: 0,
      totalCarbs: 0,
      totalFats: 0,
      totalProtein: 0,
      carbsCalories: 0,
      fatsCalories: 0,
      proteinCalories: 0,
      carbsPercent: 0,
      fatsPercent: 0,
      proteinPercent: 0,
    };
  }

  let totalCalories = 0;
  let totalCarbs = 0;
  let totalFats = 0;
  let totalProtein = 0;

  items.forEach((item) => {
    if (!item) return;

    const resolved = resolveMealItemNutrition(item);
    totalCalories += resolved.calories;
    totalCarbs += resolved.carbs;
    totalFats += resolved.fats;
    totalProtein += resolved.protein;
  });

  const carbsCalories = totalCarbs * 4;
  const fatsCalories = totalFats * 9;
  const proteinCalories = totalProtein * 4;

  const macroCalories = carbsCalories + fatsCalories + proteinCalories;

  let carbsPercent = 0;
  let fatsPercent = 0;
  let proteinPercent = 0;

  if (macroCalories > 0) {
    carbsPercent = (carbsCalories / macroCalories) * 100;
    fatsPercent = (fatsCalories / macroCalories) * 100;
    proteinPercent = (proteinCalories / macroCalories) * 100;
  }

  return {
    totalCalories,
    totalCarbs,
    totalFats,
    totalProtein,
    carbsCalories,
    fatsCalories,
    proteinCalories,
    carbsPercent,
    fatsPercent,
    proteinPercent,
  };
};

export const calculateMealPlanNutrition = (
  mealPlan?: MealPlan | null
): MealPlanNutrition => {
  if (!mealPlan) {
    return calculateMealItemsNutrition([]);
  }

  const allItems: MealItem[] = [
    ...(mealPlan.breakfast || []),
    ...(mealPlan.lunch || []),
    ...(mealPlan.dinner || []),
    ...(mealPlan.snack || []),
  ];

  return calculateMealItemsNutrition(allItems);
};


//
export const getMealItems = async (): Promise<MealItem[]> => {
  try {
    const response = await api.get('/meal-plan/meal-items');
    return response.data.data;
  } catch (error) {
    throw error;
  }
};
//
export const getMealPlan = async (): Promise<MealPlan[]> => {
  try {
    const response = await api.get('/meal-plan');
    return response.data.data;
  } catch (error) {
    throw error;
  }
};
//
export const createMealPlan = async (
  mealPlan: CreateMealPlanDto
): Promise<ApiResponse<MealPlan>> => {
  try {

    const response = await api.post('/meal-plan', mealPlan);
    return response.data;
  } catch (error) {
    console.log(error);
    throw error;
  }
};
//
export const updateMealPlan = async (
  id: string,
  mealPlan: CreateMealPlanDto
): Promise<ApiResponse<MealPlan>> => {
  try {
    const response = await api.put(`/meal-plan/${id}`, mealPlan);

    return response.data;
  } catch (error) {
    console.log(error);
    throw error;
  }
};
//
// export const getCurrentMealPlan = async (): Promise<MealPlan[]> => {
//   try {
//     const response = await api.get('/meal-plan');

//     return response.data.data;
//   } catch (error) {
//     console.log(error);
//     throw error;
//   }
// };
// //
// export const getClientMealForTrainerView = async (): Promise<MealPlan[]> => {
//   try {
//     const response = await api.get('/meal-plan');
//     return response.data.data;
//   } catch (error) {
//     throw error;
//   }
// };
