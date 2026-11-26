
import { describe, expect, it } from "vitest";

import type { Ingredient } from "../../types/menu.types";
 

import { editReservation } from "./reservation-edit";
import type { CartItem } from "../../types/cart.types.ts";

describe("editReservation", () => {
  const ingredients: Ingredient[] = [
    { id: "egg", name: "Egg", stock: 8 },
    { id: "cheese", name: "Cheese", stock: 4 },
  ];

  const activeItem: CartItem = {
    id: "cart-1",
    reservationId: "request-1",
    config: { eggs: { fried: 2 } },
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

  const serverTime = "2026-11-25T04:02:00.000Z";

  it("should edit reservation and atomically replace stock allocation", () => {
    const result = editReservation(
      {
        itemId: "cart-1",
        config: { eggs: { fried: 4 } },
        quantity: 1,
        requirements: [
          { ingredientId: "egg", quantity: 4 },
          { ingredientId: "cheese", quantity: 2 },
        ],
      },
      createState(),
      serverTime
    );

    expect(result.success).toBe(true);
    expect(result.state.ingredients).toEqual([
      { id: "egg", name: "Egg", stock: 6 },
      { id: "cheese", name: "Cheese", stock: 3 },
    ]);
    expect(result.item?.allocation).toEqual([
      { ingredientId: "egg", quantity: 4 },
      { ingredientId: "cheese", quantity: 2 },
    ]);
  });

  it("should preserve old reservation when new stock is unavailable", () => {
    const state = createState();

    const result = editReservation(
      {
        itemId: "cart-1",
        config: { eggs: { fried: 8 } },
        quantity: 1,
        requirements: [
          { ingredientId: "egg", quantity: 20 },
        ],
      },
      state,
      serverTime
    );

    expect(result.success).toBe(false);
    expect(result.state).toBe(state);
    expect(result.state.ingredients).toEqual(ingredients);
    expect(result.item?.allocation).toEqual(
      activeItem.allocation
    );
  });

  it("should not allow editing expired reservations", () => {
    const state = createState();

    const result = editReservation(
      {
        itemId: "cart-1",
        config: { eggs: { fried: 4 } },
        quantity: 1,
        requirements: [
          { ingredientId: "egg", quantity: 4 },
        ],
      },
      state,
      "2026-11-25T04:05:00.000Z"
    );

    expect(result.success).toBe(false);
    expect(result.item?.status).toBe("expired");
    expect(result.message).toBe(
      "Expired reservation cannot be edited."
    );
    expect(result.state.ingredients).toEqual([
      { id: "egg", name: "Egg", stock: 10 },
      { id: "cheese", name: "Cheese", stock: 5 },
    ]);
  });

  it("should reject invalid quantity without changing state", () => {
    const state = createState();

    const result = editReservation(
      {
        itemId: "cart-1",
        config: {},
        quantity: 0,
        requirements: [],
      },
      state,
      serverTime
    );

    expect(result.success).toBe(false);
    expect(result.state).toBe(state);
  });

  it("should preserve the original reservation expiry", () => {
    const result = editReservation(
      {
        itemId: "cart-1",
        config: { eggs: { fried: 3 } },
        quantity: 1,
        requirements: [
          { ingredientId: "egg", quantity: 3 },
        ],
      },
      createState(),
      serverTime
    );

    expect(result.success).toBe(true);
    expect(result.item?.expiresAt).toBe(
      activeItem.expiresAt
    );
  });
});
