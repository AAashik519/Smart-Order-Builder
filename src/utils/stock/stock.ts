
import type { Ingredient, MenuGroup } from "../../types/menu.types";
import type { MenuConfig } from "../validation/validation.types";
import type {
  IngredientRequirement,
  StockCheckResult,
  StockShortage,
} from "./stock.types";

export const getIngredientRequirements = (
  config: MenuConfig,
  groups: MenuGroup[],
  itemQuantity = 1
): IngredientRequirement[] => {
  const requirements = new Map<string, number>();

  groups.forEach((group) => {
    const selectedOptions = config[group.id] ?? {};

    group.options.forEach((option) => {
      const selectedQuantity = selectedOptions[option.id] ?? 0;

      if (selectedQuantity <= 0) return;

      option.ingredients.forEach((ingredient) => {
        const requiredQuantity =
          ingredient.quantity * selectedQuantity * itemQuantity;

        const currentQuantity =
          requirements.get(ingredient.ingredientId) ?? 0;

        requirements.set(
          ingredient.ingredientId,
          currentQuantity + requiredQuantity
        );
      });
    });
  });

  return Array.from(requirements, ([ingredientId, quantity]) => ({
    ingredientId,
    quantity,
  }));
};

export const checkIngredientStock = (
  requirements: IngredientRequirement[],
  ingredients: Ingredient[],
  existingAllocation: IngredientRequirement[] = []
): StockCheckResult => {
  const existingAllocationMap = new Map(
    existingAllocation.map((item) => [item.ingredientId, item.quantity])
  );

  const shortages: StockShortage[] = [];

  requirements.forEach((requirement) => {
    const ingredient = ingredients.find(
      (item) => item.id === requirement.ingredientId
    );

    if (!ingredient) {
      shortages.push({
        ingredientId: requirement.ingredientId,
        ingredientName: requirement.ingredientId,
        required: requirement.quantity,
        available: 0,
        shortage: requirement.quantity,
      });

      return;
    }

    const available =
      ingredient.stock +
      (existingAllocationMap.get(requirement.ingredientId) ?? 0);

    if (requirement.quantity > available) {
      shortages.push({
        ingredientId: ingredient.id,
        ingredientName: ingredient.name,
        required: requirement.quantity,
        available,
        shortage: requirement.quantity - available,
      });
    }
  });

  return {
    isAvailable: shortages.length === 0,
    shortages,
  };
};

export const getAvailableIngredientStock = (
  ingredientId: string,
  ingredients: Ingredient[]
): number => {
  const ingredient = ingredients.find(
    (item) => item.id === ingredientId
  );

  return ingredient?.stock ?? 0;
};


export const formatShortages = (
  shortages: StockShortage[],
): string => {
  const parts = shortages.map(
    (shortage) =>
      `${shortage.shortage} ${shortage.ingredientName.toLowerCase()}`,
  );

  return `Short: ${parts.join(", ")}`;
};

export const isOptionAvailable = (
  optionIngredients: { ingredientId: string; quantity: number }[],
  ingredients: Ingredient[],
  selectedQuantity = 0
): boolean => {
  return optionIngredients.every((usage) => {
    const availableStock = getAvailableIngredientStock(
      usage.ingredientId,
      ingredients
    );

    return availableStock >= usage.quantity * (selectedQuantity + 1);
  });
};

