
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useOrders } from "./useOrders";

const { getOrdersMock } = vi.hoisted(() => ({
  getOrdersMock: vi.fn(),
}));

vi.mock("../services/order.service", () => ({
  getOrders: getOrdersMock,
}));

describe("useOrders", () => {
  const mockResponse = {
    orders: [],
    total: 0,
    serverTime: "2026-11-25T10:00:00.000Z",
  };

  beforeEach(() => {
    getOrdersMock.mockReset();
  });

  it("should start with loading state", () => {
    getOrdersMock.mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useOrders());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.orders).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("should fetch orders on mount", async () => {
    getOrdersMock.mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useOrders());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(getOrdersMock).toHaveBeenCalledTimes(1);
    expect(result.current.orders).toEqual([]);
    expect(result.current.total).toBe(0);
    expect(result.current.serverTime).toBe(mockResponse.serverTime);
  });

  it("should expose fetched order data", async () => {
    const orderResponse = {
      orders: [
        {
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
          createdAt: "2026-11-25T09:00:00.000Z",
        },
      ],
      total: 1,
      serverTime: "2026-11-25T10:00:00.000Z",
    };

    getOrdersMock.mockResolvedValue(orderResponse);

    const { result } = renderHook(() => useOrders());

    await waitFor(() => {
      expect(result.current.total).toBe(1);
    });

    expect(result.current.orders).toEqual(orderResponse.orders);
    expect(result.current.orders[0]?.id).toBe("order-001");
  });

  it("should refresh orders when refresh is called", async () => {
    getOrdersMock
      .mockResolvedValueOnce(mockResponse)
      .mockResolvedValueOnce({
        ...mockResponse,
        total: 2,
      });

    const { result } = renderHook(() => useOrders());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(getOrdersMock).toHaveBeenCalledTimes(2);
    expect(result.current.total).toBe(2);
    expect(result.current.isLoading).toBe(false);
  });

  it("should handle API errors", async () => {
    getOrdersMock.mockRejectedValue(new Error("Unable to fetch orders."));

    const { result } = renderHook(() => useOrders());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBe("Unable to fetch orders.");
    expect(result.current.orders).toEqual([]);
  });

  it("should preserve existing orders when refresh fails", async () => {
    const orderResponse = {
      orders: [
        {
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
          createdAt: "2026-11-25T09:00:00.000Z",
        },
      ],
      total: 1,
      serverTime: "2026-11-25T10:00:00.000Z",
    };

    getOrdersMock
      .mockResolvedValueOnce(orderResponse)
      .mockRejectedValueOnce(new Error("Network error"));

    const { result } = renderHook(() => useOrders());

    await waitFor(() => {
      expect(result.current.total).toBe(1);
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.orders).toEqual(orderResponse.orders);
    expect(result.current.total).toBe(1);
    expect(result.current.error).toBe("Network error");
  });
});
