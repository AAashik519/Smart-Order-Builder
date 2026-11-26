
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

import {
  renderHook,
  act,
} from "@testing-library/react";

import { usePricePreview } from "./usePricePreview";
import { priceService } from "../services/price.service";

import type { PricePreview } from "../services/price.service";
import type { PricingCartItem } from "../utils/pricing/pricing.types";

vi.mock("../services/price.service", () => ({
  priceService: {
    getPrice: vi.fn(),
  },
}));

const mockCart: PricingCartItem[] = [
  {
    id: "cart-1",
    quantity: 1,
    config: {
      bread: { toast: 1 },
      eggs: { fried: 2 },
    },
  },
];

const mockPricePreview: PricePreview = {
  breakdown: {
    basePrice: 25000,
    optionsTotal: 6000,
    extraDiscount: 0,
    conditionalDiscount: 0,
    itemSubtotal: 31000,
    promoDiscount: 0,
    subtotal: 31000,
    discountedSubtotal: 31000,
    vat: 1550,
    payable: 33000,
    appliedPromo: null,
  },
  serverTime: "2026-11-25T03:00:00.000Z",
};

describe("usePricePreview", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it("should debounce API requests by 300ms", async () => {
    vi.mocked(priceService.getPrice).mockResolvedValue(
      mockPricePreview
    );

    renderHook(() => usePricePreview(mockCart));

    expect(priceService.getPrice).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });

    expect(priceService.getPrice).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });

    expect(priceService.getPrice).toHaveBeenCalledTimes(1);
  });

  it("should update price preview after successful API response", async () => {
    vi.mocked(priceService.getPrice).mockResolvedValue(
      mockPricePreview
    );

    const { result } = renderHook(() =>
      usePricePreview(mockCart)
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(result.current.pricePreview).toEqual(
      mockPricePreview
    );

    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it("should show an error when API request fails", async () => {
    vi.mocked(priceService.getPrice).mockRejectedValue(
      new Error("Price preview failed")
    );

    const { result } = renderHook(() =>
      usePricePreview(mockCart)
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(result.current.error).toBe(
      "Price preview failed"
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.pricePreview).toBeNull();
  });

  it("should allow retry after API failure", async () => {
    vi.mocked(priceService.getPrice)
      .mockRejectedValueOnce(new Error("Temporary failure"))
      .mockResolvedValueOnce(mockPricePreview);

    const { result } = renderHook(() =>
      usePricePreview(mockCart)
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(result.current.error).toBe("Temporary failure");

    act(() => {
      result.current.retry();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(result.current.pricePreview).toEqual(
      mockPricePreview
    );

    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(priceService.getPrice).toHaveBeenCalledTimes(2);
  });

  it("should ignore stale API responses", async () => {
    let resolveFirstRequest!: (value: PricePreview) => void;
    let resolveSecondRequest!: (value: PricePreview) => void;

    const firstRequest = new Promise<PricePreview>((resolve) => {
      resolveFirstRequest = resolve;
    });

    const secondRequest = new Promise<PricePreview>((resolve) => {
      resolveSecondRequest = resolve;
    });

    vi.mocked(priceService.getPrice)
      .mockReturnValueOnce(firstRequest)
      .mockReturnValueOnce(secondRequest);

    const { result, rerender } = renderHook(
      ({ cart }) => usePricePreview(cart),
      {
        initialProps: { cart: mockCart },
      }
    );

    // Start first request
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(priceService.getPrice).toHaveBeenCalledTimes(1);

    const updatedCart: PricingCartItem[] = [
      {
        ...mockCart[0],
        quantity: 2,
      },
    ];

    // Start second request
    rerender({ cart: updatedCart });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(priceService.getPrice).toHaveBeenCalledTimes(2);

    const latestPrice: PricePreview = {
      ...mockPricePreview,
      breakdown: {
        ...mockPricePreview.breakdown,
        payable: 60000,
      },
    };

    const stalePrice: PricePreview = {
      ...mockPricePreview,
      breakdown: {
        ...mockPricePreview.breakdown,
        payable: 30000,
      },
    };

    // Second request completes first
    await act(async () => {
      resolveSecondRequest(latestPrice);
      await secondRequest;
    });

    expect(result.current.pricePreview).toEqual(latestPrice);

    // First request completes later
    await act(async () => {
      resolveFirstRequest(stalePrice);
      await firstRequest;
    });

    // Old response must not overwrite latest price
    expect(result.current.pricePreview).toEqual(latestPrice);
  });
});
