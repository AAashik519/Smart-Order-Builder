
import type { Ingredient } from "../../types/menu.types";
import type {
  IngredientRequirement,
  StockShortage,
} from "../stock/stock.types";
import { checkIngredientStock } from "../stock/stock";

export interface ReservationResult {
  success: boolean;
  ingredients: Ingredient[];
  allocation: IngredientRequirement[];
  shortages: StockShortage[];
}

export const reserveIngredients = (
  requirements: IngredientRequirement[],
  ingredients: Ingredient[]
): ReservationResult => {
  const stockCheck = checkIngredientStock(
    requirements,
    ingredients
  );

  if (!stockCheck.isAvailable) {
    return {
      success: false,
      ingredients,
      allocation: [],
      shortages: stockCheck.shortages,
    };
  }

  const requirementMap = new Map(
    requirements.map((item) => [
      item.ingredientId,
      item.quantity,
    ])
  );

  const updatedIngredients = ingredients.map((ingredient) => {
    const reservedQuantity =
      requirementMap.get(ingredient.id) ?? 0;

    return {
      ...ingredient,
      stock: ingredient.stock - reservedQuantity,
    };
  });

  return {
    success: true,
    ingredients: updatedIngredients,
    allocation: requirements.map((item) => ({ ...item })),
    shortages: [],
  };
};

export const releaseIngredients = (
  allocation: IngredientRequirement[],
  ingredients: Ingredient[]
): Ingredient[] => {
  const allocationMap = new Map<string, number>();

  allocation.forEach((item) => {
    const currentQuantity =
      allocationMap.get(item.ingredientId) ?? 0;

    allocationMap.set(
      item.ingredientId,
      currentQuantity + item.quantity
    );
  });

  return ingredients.map((ingredient) => {
    const releasedQuantity =
      allocationMap.get(ingredient.id) ?? 0;

    return {
      ...ingredient,
      stock: ingredient.stock + releasedQuantity,
    };
  });
};
