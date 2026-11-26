
import { describe, expect, it } from "vitest";

import type { Ingredient } from "../../types/menu.types";
import type { IngredientRequirement } from "../stock/stock.types";

import {
  releaseIngredients,
  reserveIngredients,
} from "./reservation";

describe("reserveIngredients", () => {
  const ingredients: Ingredient[] = [
    { id: "egg", name: "Egg", stock: 10 },
    { id: "cheese", name: "Cheese", stock: 5 },
    { id: "bread", name: "Bread", stock: 8 },
  ];

  it("should reserve all ingredients when stock is available", () => {
    const requirements: IngredientRequirement[] = [
      { ingredientId: "egg", quantity: 2 },
      { ingredientId: "cheese", quantity: 1 },
    ];

    const result = reserveIngredients(requirements, ingredients);

    expect(result.success).toBe(true);
    expect(result.ingredients).toEqual([
      { id: "egg", name: "Egg", stock: 8 },
      { id: "cheese", name: "Cheese", stock: 4 },
      { id: "bread", name: "Bread", stock: 8 },
    ]);
    expect(result.allocation).toEqual(requirements);
    expect(result.shortages).toEqual([]);
  });

  it("should not reserve anything when one ingredient is unavailable", () => {
    const requirements: IngredientRequirement[] = [
      { ingredientId: "egg", quantity: 2 },
      { ingredientId: "cheese", quantity: 6 },
    ];

    const result = reserveIngredients(requirements, ingredients);

    expect(result.success).toBe(false);
    expect(result.ingredients).toBe(ingredients);
    expect(result.allocation).toEqual([]);
    expect(result.shortages).toHaveLength(1);
    expect(result.shortages[0].ingredientId).toBe("cheese");
  });

  it("should not mutate the original ingredients", () => {
    const requirements: IngredientRequirement[] = [
      { ingredientId: "egg", quantity: 3 },
    ];

    reserveIngredients(requirements, ingredients);

    expect(ingredients[0].stock).toBe(10);
  });

  it("should return unchanged stock for empty requirements", () => {
    const result = reserveIngredients([], ingredients);

    expect(result.success).toBe(true);
    expect(result.ingredients).toEqual(ingredients);
    expect(result.allocation).toEqual([]);
  });
});

describe("releaseIngredients", () => {
  it("should restore reserved ingredient stock", () => {
    const reservedIngredients: Ingredient[] = [
      { id: "egg", name: "Egg", stock: 8 },
      { id: "cheese", name: "Cheese", stock: 4 },
      { id: "bread", name: "Bread", stock: 8 },
    ];

    const allocation: IngredientRequirement[] = [
      { ingredientId: "egg", quantity: 2 },
      { ingredientId: "cheese", quantity: 1 },
    ];

    const result = releaseIngredients(
      allocation,
      reservedIngredients
    );

    expect(result).toEqual([
      { id: "egg", name: "Egg", stock: 10 },
      { id: "cheese", name: "Cheese", stock: 5 },
      { id: "bread", name: "Bread", stock: 8 },
    ]);
  });

  it("should not mutate the original ingredients", () => {
    const ingredients: Ingredient[] = [
      { id: "egg", name: "Egg", stock: 10 },
      { id: "cheese", name: "Cheese", stock: 5 },
      { id: "bread", name: "Bread", stock: 8 },
    ];

    const allocation: IngredientRequirement[] = [
      { ingredientId: "egg", quantity: 2 },
    ];

    const result = releaseIngredients(allocation, ingredients);

    expect(ingredients[0].stock).toBe(10);
    expect(result[0].stock).toBe(12);
  });

  it("should handle empty allocation", () => {
    const ingredients: Ingredient[] = [
      { id: "egg", name: "Egg", stock: 10 },
    ];

    const result = releaseIngredients([], ingredients);

    expect(result).toEqual(ingredients);
  });

  it("should combine duplicate ingredient allocations", () => {
    const ingredients: Ingredient[] = [
      { id: "egg", name: "Egg", stock: 10 },
    ];

    const allocation: IngredientRequirement[] = [
      { ingredientId: "egg", quantity: 2 },
      { ingredientId: "egg", quantity: 3 },
    ];

    const result = releaseIngredients(allocation, ingredients);

    expect(result[0].stock).toBe(15);
  });
});
