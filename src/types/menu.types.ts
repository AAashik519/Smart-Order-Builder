
import type { ValidationGroup } from "../utils/validation/validation.types";

export interface IngredientUsage {
  ingredientId: string;
  quantity: number;
}

export interface MenuOption {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
  ingredients: IngredientUsage[];
}

export interface MenuGroup extends ValidationGroup {
  options: MenuOption[];
}

export interface Menu {
  id: string;
  name: string;
  basePrice: number;
  groups: MenuGroup[];
}

export interface Ingredient {
  id: string;
  name: string;
  stock: number;
}

export interface MenuRule {
  id: string;
  type: "requires" | "excludes" | "overrideLimit";
  sourceOptionId: string;
  targetOptionIds?: string[];
  targetGroupId?: string;
  max?: number;
}
