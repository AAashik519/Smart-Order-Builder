
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { setupServer } from "msw/node";

import fixtures from "../data/fixtures.json";

import type { MenuConfig } from "../utils/validation/validation.types";
import type { Order, PaymentMethod } from "../types/order.types";

import { handlers } from "./handlers";
import { resetReservationStore } from "./reservation-store";

const server = setupServer(...handlers);

interface CheckoutApiResponse {
  success: boolean;
  data: {
    order: Order | null;
    items: Array<{
      id: string;
      status: string;
    }>;
    ingredients: Array<{
      id: string;
      name: string;
      stock: number;
    }>;
  };
  message?: string;
  serverTime: string;
}

const createValidConfig = (): MenuConfig => {
  const config: MenuConfig = {};

  fixtures.menu.groups.forEach((group) => {
    const requiredQuantity = group.min ?? 0;
    const firstOption = group.options[0];

    if (requiredQuantity > 0 && firstOption) {
      config[group.id] = {
        [firstOption.id]: requiredQuantity,
      };
    }
  });

  return config;
};

const reserveBreakfast = async (
  idempotencyKey = "reservation-1"
): Promise<string> => {
  const response = await fetch(
    "http://localhost/api/reservations",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        idempotencyKey,
        config: createValidConfig(),
        quantity: 1,
      }),
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success || !result.data.item) {
    throw new Error("Unable to create test reservation.");
  }

  return result.data.item.id;
};

const sendCheckoutRequest = async (
  idempotencyKey: string,
  paymentMethod: PaymentMethod
): Promise<Response> => {
  return fetch("http://localhost/api/checkout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      idempotencyKey,
      paymentMethod,
    }),
  });
};

const getReservations = async () => {
  return fetch("http://localhost/api/reservations");
};

describe("POST /api/checkout", () => {
  beforeAll(() => {
    server.listen();
  });

  beforeEach(() => {
    resetReservationStore();
  });

  afterAll(() => {
    server.close();
  });

  it.each([
    "card",
    "bkash",
    "cash",
  ] as const)(
    "should complete checkout using %s payment",
    async (paymentMethod) => {
      await reserveBreakfast();

      const response = await sendCheckoutRequest(
        `checkout-${paymentMethod}`,
        paymentMethod
      );

      const result =
        (await response.json()) as CheckoutApiResponse;

      expect(response.status).toBe(201);
      expect(result.success).toBe(true);
      expect(result.data.order).not.toBeNull();

      expect(result.data.order?.paymentMethod).toBe(
        paymentMethod
      );

      expect(result.data.order?.status).toBe("paid");

      expect(result.data.order?.items).toHaveLength(1);

      expect(result.data.order?.total).toBe(
        result.data.order?.breakdown.payable
      );

      expect(result.serverTime).toBeTruthy();
    }
  );

  it("should remove checked-out items from cart", async () => {
    await reserveBreakfast();

    const checkoutResponse = await sendCheckoutRequest(
      "checkout-cart-clear",
      "card"
    );

    expect(checkoutResponse.status).toBe(201);

    const response = await getReservations();

    const result =
      (await response.json()) as {
        success: boolean;
        data: {
          items: unknown[];
          ingredients: Array<{
            id: string;
            stock: number;
          }>;
        };
      };

    expect(result.data.items).toHaveLength(0);
  });

  it("should not release sold ingredients after checkout", async () => {
    const reservationResponse = await fetch(
      "http://localhost/api/reservations",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          idempotencyKey: "stock-reservation",
          config: createValidConfig(),
          quantity: 1,
        }),
      }
    );

    const reservationResult =
      await reservationResponse.json();

    const reservedStock =
      reservationResult.data.ingredients;

    await sendCheckoutRequest(
      "checkout-stock",
      "bkash"
    );

    const response = await getReservations();

    const result =
      (await response.json()) as CheckoutApiResponse;

    const eggStockAfterCheckout =
      result.data.ingredients.find(
        (item) => item.id === "egg"
      )?.stock;

    const eggStockBeforeCheckout =
      reservedStock.find(
        (item: { id: string }) => item.id === "egg"
      )?.stock;

    expect(eggStockAfterCheckout).toBe(
      eggStockBeforeCheckout
    );
  });

  it("should return the same order for duplicate checkout request", async () => {
    await reserveBreakfast();

    const firstResponse = await sendCheckoutRequest(
      "checkout-duplicate",
      "card"
    );

    const firstResult =
      (await firstResponse.json()) as CheckoutApiResponse;

    const secondResponse = await sendCheckoutRequest(
      "checkout-duplicate",
      "card"
    );

    const secondResult =
      (await secondResponse.json()) as CheckoutApiResponse;

    expect(firstResponse.status).toBe(201);
    expect(secondResponse.status).toBe(200);

    expect(secondResult.success).toBe(true);

    expect(secondResult.data.order?.id).toBe(
      firstResult.data.order?.id
    );

    expect(secondResult.data.order?.total).toBe(
      firstResult.data.order?.total
    );
  });

  it("should reject checkout when cart is empty", async () => {
    const response = await sendCheckoutRequest(
      "checkout-empty",
      "card"
    );

    const result =
      (await response.json()) as CheckoutApiResponse;

    expect(response.status).toBe(409);
    expect(result.success).toBe(false);

    expect(result.message).toBe(
      "No active reservations available for checkout."
    );

    expect(result.data.order).toBeNull();
  });

  it("should prevent second checkout with a different key", async () => {
    await reserveBreakfast();

    const firstResponse = await sendCheckoutRequest(
      "checkout-first",
      "card"
    );

    expect(firstResponse.status).toBe(201);

    const secondResponse = await sendCheckoutRequest(
      "checkout-second",
      "bkash"
    );

    const result =
      (await secondResponse.json()) as CheckoutApiResponse;

    expect(secondResponse.status).toBe(409);
    expect(result.success).toBe(false);

    expect(result.data.order).toBeNull();
  });

  it("should reject invalid payment method", async () => {
    await reserveBreakfast();

    const response = await fetch(
      "http://localhost/api/checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          idempotencyKey: "checkout-invalid-payment",
          paymentMethod: "crypto",
        }),
      }
    );

    const result = await response.json();

    expect(response.status).toBe(400);
    expect(result.success).toBe(false);
    expect(result.message).toBe(
      "Invalid checkout request."
    );
  });

  it("should reject invalid JSON request body", async () => {
    const response = await fetch(
      "http://localhost/api/checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: "{invalid-json",
      }
    );

    const result = await response.json();

    expect(response.status).toBe(400);
    expect(result.success).toBe(false);
    expect(result.message).toBe(
      "Invalid JSON request body."
    );
  });

  it("should reject missing idempotency key", async () => {
    await reserveBreakfast();

    const response = await fetch(
      "http://localhost/api/checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          paymentMethod: "card",
        }),
      }
    );

    expect(response.status).toBe(400);
  });
});
