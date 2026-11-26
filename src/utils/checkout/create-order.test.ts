
import {
  describe,
  expect,
  it,
} from "vitest";

import type { CartItem } from "../../types/cart.types.ts";
import type { PriceBreakdown } from "../pricing/pricing.types";
import type { CreateOrderInput } from "../../types/order.types";

import { createOrder } from "./create-order";

const activeItem: CartItem = {
  id: "cart-1",
  reservationId: "request-1",
  config: {
    eggs: {
      fried: 2,
    },
  },
  quantity: 1,
  allocation: [
    {
      ingredientId: "egg",
      quantity: 2,
    },
  ],
  status: "active",
  expiresAt: "2026-11-25T23:00:00.000Z",
};

const expiredItem: CartItem = {
  ...activeItem,
  id: "cart-2",
  reservationId: "request-2",
  status: "expired",
};

const breakdown = {
  basePrice: 25000,
  optionsTotal: 18000,
  extraDiscount: 0,
  conditionalDiscount: 0,
  subtotal: 43000,
  promoDiscount: 0,
  appliedPromo: null,
  discountedSubtotal: 43000,
  vat: 2150,
  payable: 45150,
} as PriceBreakdown;

const createInput = (
  overrides: Partial<CreateOrderInput> = {}
): CreateOrderInput => ({
  orderId: "order-1",
  items: [activeItem],
  paymentMethod: "card",
  breakdown,
  createdAt: "2026-11-25T22:00:00.000Z",
  ...overrides,
});

describe("createOrder", () => {
  it("should create an order from active reservations", () => {
    const result = createOrder(createInput());

    expect(result.success).toBe(true);

    if (!result.success) {
      return;
    }

    expect(result.order.id).toBe("order-1");
    expect(result.order.items).toHaveLength(1);
    expect(result.order.paymentMethod).toBe("card");
    expect(result.order.status).toBe("paid");
    expect(result.order.total).toBe(45150);
  });

  it("should exclude expired reservations from the order", () => {
    const result = createOrder(
      createInput({
        items: [activeItem, expiredItem],
      })
    );

    expect(result.success).toBe(true);

    if (!result.success) {
      return;
    }

    expect(result.order.items).toHaveLength(1);
    expect(result.order.items[0]?.id).toBe("cart-1");
  });

  it("should reject checkout when no active reservations exist", () => {
    const result = createOrder(
      createInput({
        items: [expiredItem],
      })
    );

    expect(result).toEqual({
      success: false,
      message:
        "No active reservations available for checkout.",
    });
  });

  it("should reject invalid payment method", () => {
    const result = createOrder(
      createInput({
        paymentMethod: "crypto" as "card",
      })
    );

    expect(result).toEqual({
      success: false,
      message: "Invalid payment method.",
    });
  });

  it("should reject empty order ID", () => {
    const result = createOrder(
      createInput({
        orderId: " ",
      })
    );

    expect(result).toEqual({
      success: false,
      message: "Invalid order ID.",
    });
  });

  it("should reject invalid creation time", () => {
    const result = createOrder(
      createInput({
        createdAt: "invalid-date",
      })
    );

    expect(result).toEqual({
      success: false,
      message: "Invalid order creation time.",
    });
  });

  it("should preserve historical price breakdown", () => {
    const result = createOrder(createInput());

    expect(result.success).toBe(true);

    if (!result.success) {
      return;
    }

    expect(result.order.breakdown).toEqual(breakdown);
    expect(result.order.total).toBe(
      result.order.breakdown.payable
    );
  });

  it("should not mutate original reservations or price breakdown", () => {
    const items = structuredClone([activeItem]);
    const originalBreakdown = structuredClone(breakdown);

    createOrder(
      createInput({
        items,
      })
    );

    expect(items).toEqual([activeItem]);
    expect(breakdown).toEqual(originalBreakdown);
  });
});
