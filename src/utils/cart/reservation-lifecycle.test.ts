
import { describe, expect, it } from "vitest";

import type { Ingredient } from "../../types/menu.types";
 

import { expireReservations } from "./reservation-lifecycle";
import type { CartItem } from "../../types/cart.types.ts";

describe("expireReservations", () => {
  const ingredients: Ingredient[] = [
    { id: "egg", name: "Egg", stock: 8 },
    { id: "cheese", name: "Cheese", stock: 4 },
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
    expiresAt: "2026-11-25T04:05:00.000Z",
  };

  const createState = () => ({
    ingredients: [...ingredients],
    items: [{ ...activeItem }],
  });

  it("should expire reservation when expiry time is reached", () => {
    const result = expireReservations(
      createState(),
      "2026-11-25T04:05:00.000Z"
    );

    expect(result.state.items[0].status).toBe("expired");
    expect(result.state.ingredients).toEqual([
      { id: "egg", name: "Egg", stock: 10 },
      { id: "cheese", name: "Cheese", stock: 5 },
    ]);
    expect(result.expiredIds).toEqual(["cart-1"]);
  });

  it("should not expire reservation before expiry time", () => {
    const result = expireReservations(
      createState(),
      "2026-11-25T04:04:59.999Z"
    );

    expect(result.state.items[0].status).toBe("active");
    expect(result.state.ingredients).toEqual(ingredients);
    expect(result.expiredIds).toEqual([]);
  });

  it("should not release stock twice", () => {
    const firstResult = expireReservations(
      createState(),
      "2026-11-25T04:05:00.000Z"
    );

    const secondResult = expireReservations(
      firstResult.state,
      "2026-11-25T04:06:00.000Z"
    );

    expect(secondResult.state.ingredients).toEqual([
      { id: "egg", name: "Egg", stock: 10 },
      { id: "cheese", name: "Cheese", stock: 5 },
    ]);
    expect(secondResult.expiredIds).toEqual([]);
  });

  it("should preserve expired items in cart", () => {
    const result = expireReservations(
      createState(),
      "2026-11-25T04:05:00.000Z"
    );

    expect(result.state.items).toHaveLength(1);
    expect(result.state.items[0].id).toBe("cart-1");
    expect(result.state.items[0].status).toBe("expired");
  });

  it("should not mutate the original state", () => {
    const state = createState();

    expireReservations(
      state,
      "2026-11-25T04:05:00.000Z"
    );

    expect(state.items[0].status).toBe("active");
    expect(state.ingredients[0].stock).toBe(8);
  });

  it("should handle invalid server time safely", () => {
    const state = createState();

    const result = expireReservations(state, "invalid-date");

    expect(result.state).toBe(state);
    expect(result.expiredIds).toEqual([]);
  });
});
