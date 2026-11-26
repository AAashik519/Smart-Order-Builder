
import { describe, expect, it } from "vitest";

import type { Ingredient } from "../../types/menu.types";
 

import { removeCartItem } from "./remove-cart-item";
import type { CartItem } from "../../types/cart.types.ts";

describe("removeCartItem", () => {
  const ingredients: Ingredient[] = [
    { id: "egg", name: "Egg", stock: 8 },
    { id: "cheese", name: "Cheese", stock: 3 },
  ];

  const activeItem: CartItem = {
    id: "cart-1",
    reservationId: "request-1",
    config: {},
    quantity: 1,
    allocation: [
      { ingredientId: "egg", quantity: 2 },
      { ingredientId: "cheese", quantity: 1 },
    ],
    status: "active",
    expiresAt: "2026-11-25T04:30:00.000Z",
  };

  const createState = () => ({
    ingredients: [...ingredients],
    items: [{ ...activeItem }],
  });

  it("should remove active item and release its stock", () => {
    const result = removeCartItem("cart-1", createState());

    expect(result.success).toBe(true);
    expect(result.state.items).toHaveLength(0);
    expect(result.state.ingredients).toEqual([
      { id: "egg", name: "Egg", stock: 10 },
      { id: "cheese", name: "Cheese", stock: 4 },
    ]);
  });

  it("should remove expired item without releasing stock again", () => {
    const state = {
      ingredients: [...ingredients],
      items: [
        {
          ...activeItem,
          status: "expired" as const,
        },
      ],
    };

    const result = removeCartItem("cart-1", state);

    expect(result.success).toBe(true);
    expect(result.state.items).toHaveLength(0);
    expect(result.state.ingredients).toEqual(ingredients);
  });

  it("should not change state when item does not exist", () => {
    const state = createState();

    const result = removeCartItem("unknown-item", state);

    expect(result.success).toBe(false);
    expect(result.state).toBe(state);
    expect(result.message).toBe("Cart item not found.");
  });

  it("should not mutate the original state", () => {
    const state = createState();

    const originalIngredients = structuredClone(
      state.ingredients
    );
    const originalItems = structuredClone(state.items);

    removeCartItem("cart-1", state);

    expect(state.ingredients).toEqual(originalIngredients);
    expect(state.items).toEqual(originalItems);
  });
});
