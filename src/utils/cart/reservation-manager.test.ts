
import { describe, expect, it } from "vitest";

import type { Ingredient } from "../../types/menu.types";
import type { MenuConfig } from "../validation/validation.types";

import { createReservation } from "./reservation-manager";

describe("createReservation", () => {
  const ingredients: Ingredient[] = [
    { id: "egg", name: "Egg", stock: 10 },
    { id: "cheese", name: "Cheese", stock: 5 },
  ];

  const config: MenuConfig = {
    bread: {},
    eggs: { fried: 2 },
  };

  const createState = () => ({
    ingredients: [...ingredients],
    items: [],
  });

  const serverTime = "2026-11-25T04:00:00.000Z";

  it("should create a reservation successfully", () => {
    const result = createReservation(
      {
        idempotencyKey: "request-1",
        config,
        quantity: 1,
        requirements: [
          { ingredientId: "egg", quantity: 2 },
        ],
      },
      createState(),
      serverTime
    );

    expect(result.success).toBe(true);
    expect(result.state.ingredients[0].stock).toBe(8);
    expect(result.state.items).toHaveLength(1);
    expect(result.item?.status).toBe("active");
  });

  it("should prevent duplicate reservations", () => {
    const initialState = createState();

    const input = {
      idempotencyKey: "request-1",
      config,
      quantity: 1,
      requirements: [
        { ingredientId: "egg", quantity: 2 },
      ],
    };

    const firstResult = createReservation(
      input,
      initialState,
      serverTime
    );

    const secondResult = createReservation(
      input,
      firstResult.state,
      serverTime
    );

    expect(secondResult.success).toBe(true);
    expect(secondResult.state.items).toHaveLength(1);
    expect(secondResult.state.ingredients[0].stock).toBe(8);
    expect(secondResult.item?.id).toBe(firstResult.item?.id);
  });

  it("should not update stock when reservation fails", () => {
    const initialState = createState();

    const result = createReservation(
      {
        idempotencyKey: "request-2",
        config,
        quantity: 1,
        requirements: [
          { ingredientId: "cheese", quantity: 6 },
        ],
      },
      initialState,
      serverTime
    );

    expect(result.success).toBe(false);
    expect(result.state).toBe(initialState);
    expect(result.state.ingredients[1].stock).toBe(5);
    expect(result.state.items).toHaveLength(0);
  });

  it("should expire reservation after five minutes", () => {
    const result = createReservation(
      {
        idempotencyKey: "request-3",
        config,
        quantity: 1,
        requirements: [
          { ingredientId: "egg", quantity: 2 },
        ],
      },
      createState(),
      serverTime
    );

    expect(result.item?.expiresAt).toBe(
      "2026-11-25T04:05:00.000Z"
    );
  });

  it("should reject invalid quantity", () => {
    const result = createReservation(
      {
        idempotencyKey: "request-4",
        config,
        quantity: 0,
        requirements: [],
      },
      createState(),
      serverTime
    );

    expect(result.success).toBe(false);
    expect(result.state.ingredients[0].stock).toBe(10);
  });
});
