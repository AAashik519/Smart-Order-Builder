
import { describe, expect, it } from "vitest";

import {
  act,
  renderHook,
} from "@testing-library/react";

import type { Menu } from "../types/menu.types";
import type { Ingredient } from "../types/menu.types";
import type { IngredientRequirement } from "../utils/stock/stock.types";

import { useMenuConfig } from "./useMenuConfig";

const testMenu: Menu = {
  id: "breakfast",
  name: "Build Your Breakfast",
  basePrice: 25000,
  groups: [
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
          ingredients: [
            {
              ingredientId: "egg",
              quantity: 1,
            },
          ],
        },
      ],
    },
  ],
};

const ingredients: Ingredient[] = [
  {
    id: "egg",
    name: "Egg",
    stock: 2,
  },
];

describe("useMenuConfig", () => {
  it("should update option quantity when stock is available", () => {
    const { result } = renderHook(() =>
      useMenuConfig(testMenu, ingredients)
    );

    let updated = false;

    act(() => {
      updated = result.current.updateQuantity(
        "eggs",
        "fried",
        1
      );
    });

    expect(updated).toBe(true);

    expect(result.current.config).toEqual({
      eggs: {
        fried: 1,
      },
    });
  });

  it("should reject quantity when ingredient stock is insufficient", () => {
    const limitedIngredients: Ingredient[] = [
      {
        id: "egg",
        name: "Egg",
        stock: 1,
      },
    ];

    const { result } = renderHook(() =>
      useMenuConfig(testMenu, limitedIngredients)
    );

    act(() => {
      result.current.updateQuantity(
        "eggs",
        "fried",
        2
      );
    });

    expect(result.current.config).toEqual({});
    expect(result.current.stockError).toBe("Short: 1 egg");
  });

  it("should include existing reservation allocation while editing", () => {
    const noAvailableStock: Ingredient[] = [
      {
        id: "egg",
        name: "Egg",
        stock: 0,
      },
    ];

    const existingAllocation: IngredientRequirement[] = [
      {
        ingredientId: "egg",
        quantity: 1,
      },
    ];

    const { result } = renderHook(() =>
      useMenuConfig(
        testMenu,
        noAvailableStock,
        1,
        existingAllocation
      )
    );

    expect(
      result.current.optionAvailability.fried?.canAdd
    ).toBe(true);

    let updated = false;

    act(() => {
      updated = result.current.updateQuantity(
        "eggs",
        "fried",
        1
      );
    });

    expect(updated).toBe(true);
    expect(result.current.stockCheck.isAvailable).toBe(
      true
    );
  });

  it("should load an existing configuration", () => {
    const { result } = renderHook(() =>
      useMenuConfig(testMenu, ingredients)
    );

    act(() => {
      result.current.setConfiguration({
        eggs: {
          fried: 2,
        },
      });
    });

    expect(result.current.config).toEqual({
      eggs: {
        fried: 2,
      },
    });

    expect(result.current.selectedItems).toHaveLength(1);
  });

  it("should reset configuration and stock error", () => {
    const { result } = renderHook(() =>
      useMenuConfig(testMenu, ingredients)
    );

    act(() => {
      result.current.updateQuantity("eggs", "fried", 1);
    });

    act(() => {
      result.current.resetConfiguration();
    });

    expect(result.current.config).toEqual({});
    expect(result.current.selectedItems).toEqual([]);
    expect(result.current.stockError).toBeNull();
  });
});
