
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { checkoutOrder } from "./checkout.service";
import type { CheckoutRequest } from "./checkout.service";

describe("checkout.service", () => {
  const payload: CheckoutRequest = {
    idempotencyKey: "checkout-test-001",
    paymentMethod: "card",
  };

  const mockResponse = {
    success: true,
    data: {
      order: {
        id: "order-checkout-test-001",
        items: [],
        paymentMethod: "card",
        status: "paid",
        breakdown: {
          basePrice: 25000,
          optionsTotal: 12000,
          extraDiscount: 0,
          conditionalDiscount: 0,
          itemSubtotal: 37000,
          subtotal: 37000,
          promoDiscount: 0,
          appliedPromo: null,
          discountedSubtotal: 37000,
          vat: 1850,
          payable: 38850,
        },
        total: 38850,
        createdAt: "2026-11-25T10:00:00.000Z",
      },
      items: [],
      ingredients: [],
    },
    message: "Order created successfully.",
    serverTime: "2026-11-25T10:00:00.000Z",
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("should send checkout request to the API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockResponse), {
        status: 201,
        headers: {
          "Content-Type": "application/json",
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    await checkoutOrder(payload);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      },
    );
  });

  it("should return the created order", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockResponse), {
        status: 201,
        headers: {
          "Content-Type": "application/json",
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    const result = await checkoutOrder(payload);

    expect(result.success).toBe(true);
    expect(result.data.order.id).toBe(
      "order-checkout-test-001",
    );
    expect(result.data.order.total).toBe(38850);
    expect(result.data.order.paymentMethod).toBe("card");
  });

  it("should support bKash payment", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ...mockResponse,
          data: {
            ...mockResponse.data,
            order: {
              ...mockResponse.data.order,
              paymentMethod: "bkash",
            },
          },
        }),
        {
          status: 201,
          headers: {
            "Content-Type": "application/json",
          },
        },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    const result = await checkoutOrder({
      ...payload,
      paymentMethod: "bkash",
    });

    expect(result.data.order.paymentMethod).toBe("bkash");
  });

  it("should support cash payment", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ...mockResponse,
          data: {
            ...mockResponse.data,
            order: {
              ...mockResponse.data.order,
              paymentMethod: "cash",
            },
          },
        }),
        {
          status: 201,
          headers: {
            "Content-Type": "application/json",
          },
        },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    const result = await checkoutOrder({
      ...payload,
      paymentMethod: "cash",
    });

    expect(result.data.order.paymentMethod).toBe("cash");
  });

  it("should throw API error for failed checkout", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          message: "No active reservations found.",
        }),
        {
          status: 409,
          headers: {
            "Content-Type": "application/json",
          },
        },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    await expect(checkoutOrder(payload)).rejects.toThrow(
      "No active reservations found.",
    );
  });

  it("should use fallback message for invalid error response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("Internal Server Error", {
        status: 500,
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    await expect(checkoutOrder(payload)).rejects.toThrow(
      "Checkout failed. Please try again.",
    );
  });

  it("should propagate network errors", async () => {
    const fetchMock = vi.fn().mockRejectedValue(
      new Error("Network connection failed"),
    );

    vi.stubGlobal("fetch", fetchMock);

    await expect(checkoutOrder(payload)).rejects.toThrow(
      "Network connection failed",
    );
  });
});
