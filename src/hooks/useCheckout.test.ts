
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkoutOrder } from "../services/checkout.service";
import type { CheckoutResponse } from "../services/checkout.service";
import { useCheckout } from "./useCheckout";

vi.mock("../services/checkout.service", () => ({
  checkoutOrder: vi.fn(),
}));

const checkoutOrderMock = vi.mocked(checkoutOrder);

const mockResponse: CheckoutResponse = {
  success: true,
  data: {
    order: {
      id: "order-001",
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

describe("useCheckout", () => {
  beforeEach(() => {
    checkoutOrderMock.mockReset();
  });

  it("should initialize with default state", () => {
    const { result } = renderHook(() => useCheckout());

    expect(result.current.order).toBeNull();
    expect(result.current.isCheckingOut).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("should successfully complete checkout", async () => {
    checkoutOrderMock.mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useCheckout());

    let response: CheckoutResponse | null = null;

    await act(async () => {
      response = await result.current.checkout("card");
    });

    expect(response).toEqual(mockResponse);
    expect(result.current.order).toEqual(mockResponse.data.order);
    expect(result.current.error).toBeNull();
    expect(result.current.isCheckingOut).toBe(false);
    expect(checkoutOrderMock).toHaveBeenCalledWith({
      idempotencyKey: expect.any(String),
      paymentMethod: "card",
      couponCode: null,
    });
  });

  it("should call onSuccess after successful checkout", async () => {
    checkoutOrderMock.mockResolvedValue(mockResponse);

    const onSuccess = vi.fn();

    const { result } = renderHook(() =>
      useCheckout({ onSuccess }),
    );

    await act(async () => {
      await result.current.checkout("bkash");
    });

    expect(onSuccess).toHaveBeenCalledWith(mockResponse);
    expect(result.current.order?.id).toBe("order-001");
  });

  it("should handle checkout errors", async () => {
    checkoutOrderMock.mockRejectedValue(
      new Error("No active reservations found."),
    );

    const { result } = renderHook(() => useCheckout());

    let response: CheckoutResponse | null = null;

    await act(async () => {
      response = await result.current.checkout("card");
    });

    expect(response).toBeNull();
    expect(result.current.error).toBe(
      "No active reservations found.",
    );
    expect(result.current.order).toBeNull();
    expect(result.current.isCheckingOut).toBe(false);
  });

  it("should reuse the idempotency key when retrying a failed checkout", async () => {
    checkoutOrderMock
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce(mockResponse);

    const { result } = renderHook(() => useCheckout());

    await act(async () => {
      await result.current.checkout("card");
    });

    await act(async () => {
      await result.current.checkout("card");
    });

    const firstRequest = checkoutOrderMock.mock.calls[0]?.[0];
    const secondRequest = checkoutOrderMock.mock.calls[1]?.[0];

    expect(firstRequest?.idempotencyKey).toBe(
      secondRequest?.idempotencyKey,
    );

    expect(result.current.order?.id).toBe("order-001");
    expect(result.current.error).toBeNull();
  });

  it("should prevent duplicate checkout requests", async () => {
    let resolveCheckout: (value: CheckoutResponse) => void = () => {};

    checkoutOrderMock.mockImplementation(
      () =>
        new Promise<CheckoutResponse>((resolve) => {
          resolveCheckout = resolve;
        }),
    );

    const { result } = renderHook(() => useCheckout());

    let firstRequest: Promise<CheckoutResponse | null> | undefined;
    let secondRequest: Promise<CheckoutResponse | null> | undefined;

    act(() => {
      firstRequest = result.current.checkout("card");
      secondRequest = result.current.checkout("card");
    });

    expect(checkoutOrderMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCheckout(mockResponse);
      await firstRequest;
      await secondRequest;
    });

    expect(result.current.order?.id).toBe("order-001");
    expect(result.current.isCheckingOut).toBe(false);
  });

  it("should reset checkout state", async () => {
    checkoutOrderMock.mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useCheckout());

    await act(async () => {
      await result.current.checkout("cash");
    });

    expect(result.current.order).not.toBeNull();

    act(() => {
      result.current.resetCheckout();
    });

    await waitFor(() => {
      expect(result.current.order).toBeNull();
      expect(result.current.error).toBeNull();
    });
  });

  it("should use a new idempotency key for the next successful checkout", async () => {
    checkoutOrderMock.mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useCheckout());

    await act(async () => {
      await result.current.checkout("card");
    });

    await act(async () => {
      await result.current.checkout("bkash");
    });

    const firstKey = checkoutOrderMock.mock.calls[0]?.[0].idempotencyKey;
    const secondKey = checkoutOrderMock.mock.calls[1]?.[0].idempotencyKey;

    expect(firstKey).toBeTruthy();
    expect(secondKey).toBeTruthy();
    expect(firstKey).not.toBe(secondKey);
  });
});
