
import { describe, it, expect } from "vitest";
import {
  getIngredientRequirements,
  checkIngredientStock,
  getAvailableIngredientStock,
  isOptionAvailable,
} from "./stock";

import type { MenuGroup, Ingredient } from "../../types/menu.types";
import type { MenuConfig } from "../validation/validation.types";

const groups: MenuGroup[] = [
  {
    id: "eggs",
    name: "Eggs",
    min: 0,
    max: 6,
    options: [
      {
        id: "fried",
        name: "Fried Egg",
        price: 3000,
        imageUrl: "",
        ingredients: [{ ingredientId: "egg", quantity: 1 }],
      },
      {
        id: "omelette",
        name: "Omelette",
        price: 7000,
        imageUrl: "",
        ingredients: [{ ingredientId: "egg", quantity: 2 }],
      },
    ],
  },
];

const ingredients: Ingredient[] = [
  { id: "egg", name: "Egg", stock: 10 },
];

describe("getIngredientRequirements", () => {
  it("should calculate ingredient requirements", () => {
    const config: MenuConfig = {
      eggs: { fried: 2, omelette: 1 },
    };

    const result = getIngredientRequirements(config, groups);

    expect(result).toEqual([{ ingredientId: "egg", quantity: 4 }]);
  });

  it("should multiply requirements by item quantity", () => {
    const config: MenuConfig = {
      eggs: { fried: 2 },
    };

    const result = getIngredientRequirements(config, groups, 3);

    expect(result).toEqual([{ ingredientId: "egg", quantity: 6 }]);
  });

  it("should return empty requirements for empty config", () => {
    const result = getIngredientRequirements({}, groups);

    expect(result).toEqual([]);
  });
});

describe("checkIngredientStock", () => {
  it("should allow configuration when stock is sufficient", () => {
    const result = checkIngredientStock(
      [{ ingredientId: "egg", quantity: 8 }],
      ingredients
    );

    expect(result.isAvailable).toBe(true);
    expect(result.shortages).toEqual([]);
  });

  it("should detect exact stock shortage", () => {
    const result = checkIngredientStock(
      [{ ingredientId: "egg", quantity: 12 }],
      ingredients
    );

    expect(result.isAvailable).toBe(false);
    expect(result.shortages).toEqual([
      {
        ingredientId: "egg",
        ingredientName: "Egg",
        required: 12,
        available: 10,
        shortage: 2,
      },
    ]);
  });

  it("should include existing allocation when editing an item", () => {
    const result = checkIngredientStock(
      [{ ingredientId: "egg", quantity: 12 }],
      ingredients,
      [{ ingredientId: "egg", quantity: 4 }]
    );

    expect(result.isAvailable).toBe(true);
    expect(result.shortages).toEqual([]);
  });

  it("should report missing ingredients as shortages", () => {
    const result = checkIngredientStock(
      [{ ingredientId: "cheese", quantity: 2 }],
      ingredients
    );

    expect(result.isAvailable).toBe(false);
    expect(result.shortages[0]).toMatchObject({
      ingredientId: "cheese",
      required: 2,
      available: 0,
      shortage: 2,
    });
  });
});

describe("getAvailableIngredientStock", () => {
  it("should return available ingredient stock", () => {
    expect(getAvailableIngredientStock("egg", ingredients)).toBe(10);
  });

  it("should return zero for an unknown ingredient", () => {
    expect(getAvailableIngredientStock("unknown", ingredients)).toBe(0);
  });
});

describe("isOptionAvailable", () => {
  it("should return true when sufficient stock is available", () => {
    const result = isOptionAvailable(
      [{ ingredientId: "egg", quantity: 2 }],
      ingredients
    );

    expect(result).toBe(true);
  });

  it("should return false when stock is insufficient", () => {
    const result = isOptionAvailable(
      [{ ingredientId: "egg", quantity: 11 }],
      ingredients
    );

    expect(result).toBe(false);
  });

  it("should consider the already selected quantity", () => {
    const result = isOptionAvailable(
      [{ ingredientId: "egg", quantity: 2 }],
      ingredients,
      4
    );

    expect(result).toBe(true);
  });

  it("should return false when selected quantity exceeds stock", () => {
    const result = isOptionAvailable(
      [{ ingredientId: "egg", quantity: 2 }],
      ingredients,
      5
    );

    expect(result).toBe(false);
  });

  it("should return true for options without ingredient requirements", () => {
    const result = isOptionAvailable([], ingredients);

    expect(result).toBe(true);
  });
});
