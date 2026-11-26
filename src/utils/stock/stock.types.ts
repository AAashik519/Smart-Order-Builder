


export interface IngredientRequirement {
  ingredientId: string;
  quantity: number;
}

export interface StockShortage {
  ingredientId: string;
  ingredientName: string;
  required: number;
  available: number;
  shortage: number;
}

export interface StockCheckResult {
  isAvailable: boolean;
  shortages: StockShortage[];
}
