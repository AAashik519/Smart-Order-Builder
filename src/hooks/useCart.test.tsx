
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  act,
  renderHook,
  waitFor,
} from "@testing-library/react";

import type { CartItem } from "../types/cart.types.ts";
import type { Ingredient } from "../types/menu.types";

import type { ReservationApiResponse } from "../services/reservation.service";

import { useCart } from "./useCart";

const serviceMocks = vi.hoisted(() => ({
  getReservations: vi.fn(),
  createReservation: vi.fn(),
  updateReservation: vi.fn(),
  removeReservation: vi.fn(),
}));

vi.mock("../services/reservation.service", () => ({
  getReservations: serviceMocks.getReservations,
  createReservation: serviceMocks.createReservation,
  updateReservation: serviceMocks.updateReservation,
  removeReservation: serviceMocks.removeReservation,
}));

const initialIngredients: Ingredient[] = [
  {
    id: "egg",
    name: "Egg",
    stock: 10,
  },
  {
    id: "cheese",
    name: "Cheese",
    stock: 5,
  },
];

const cartItem: CartItem = {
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
  expiresAt: "2026-11-25T04:05:00.000Z",
};

const updatedIngredients: Ingredient[] = [
  {
    id: "egg",
    name: "Egg",
    stock: 8,
  },
  {
    id: "cheese",
    name: "Cheese",
    stock: 5,
  },
];

const createApiResponse = (
  data: Partial<ReservationApiResponse["data"]> = {},
  serverTime = new Date(
    Date.now() + 90_000
  ).toISOString()
): ReservationApiResponse => ({
  success: true,
  data: {
    item: null,
    items: [],
    ingredients: initialIngredients,
    ...data,
  },
  serverTime,
});

describe("useCart", () => {
  beforeEach(() => {
    serviceMocks.getReservations.mockReset();
    serviceMocks.createReservation.mockReset();
    serviceMocks.updateReservation.mockReset();
    serviceMocks.removeReservation.mockReset();

    serviceMocks.getReservations.mockResolvedValue(
      createApiResponse()
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should load initial cart and ingredients", async () => {
    const { result } = renderHook(() => useCart());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.items).toEqual([]);
    expect(result.current.ingredients).toEqual(
      initialIngredients
    );

    expect(
      serviceMocks.getReservations
    ).toHaveBeenCalledTimes(1);
  });

  it("should add a reservation and update cart state", async () => {
    serviceMocks.createReservation.mockResolvedValueOnce(
      createApiResponse({
        item: cartItem,
        items: [cartItem],
        ingredients: updatedIngredients,
      })
    );

    const { result } = renderHook(() => useCart());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.addToCart(
        cartItem.config,
        1
      );
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.id).toBe("cart-1");
    expect(result.current.items[0]?.quantity).toBe(1);

    expect(result.current.ingredients).toEqual(
      updatedIngredients
    );

    expect(result.current.isMutating).toBe(false);

    expect(
      serviceMocks.createReservation
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: expect.any(String),
        config: cartItem.config,
        quantity: 1,
      })
    );
  });

  it("should prevent concurrent duplicate add requests", async () => {
    let resolveCreateReservation!: (
      response: ReservationApiResponse
    ) => void;

    serviceMocks.createReservation.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveCreateReservation = resolve;
      })
    );

    const { result } = renderHook(() => useCart());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    let firstRequest!: Promise<CartItem | null>;
    let secondRequest!: Promise<CartItem | null>;

    act(() => {
      firstRequest = result.current.addToCart(
        cartItem.config,
        1
      );

      secondRequest = result.current.addToCart(
        cartItem.config,
        1
      );
    });

    expect(
      serviceMocks.createReservation
    ).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCreateReservation(
        createApiResponse({
          item: cartItem,
          items: [cartItem],
          ingredients: updatedIngredients,
        })
      );

      await Promise.all([
        firstRequest,
        secondRequest,
      ]);
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.id).toBe("cart-1");
  });

  it("should keep cart state and expose error when adding fails", async () => {
    serviceMocks.createReservation.mockRejectedValueOnce(
      new Error("Insufficient ingredient stock.")
    );

    const { result } = renderHook(() => useCart());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.addToCart(
        cartItem.config,
        100
      );
    });

    expect(result.current.items).toEqual([]);

    expect(result.current.ingredients).toEqual(
      initialIngredients
    );

    expect(result.current.error).toBe(
      "Insufficient ingredient stock."
    );

    expect(result.current.isMutating).toBe(false);
  });

  it("should update an existing reservation", async () => {
    const updatedCartItem: CartItem = {
      ...cartItem,
      quantity: 2,
    };

    serviceMocks.updateReservation.mockResolvedValueOnce(
      createApiResponse({
        item: updatedCartItem,
        items: [updatedCartItem],
        ingredients: updatedIngredients,
      })
    );

    const { result } = renderHook(() => useCart());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.updateCartItem(
        "cart-1",
        cartItem.config,
        2
      );
    });

    expect(result.current.items[0]?.quantity).toBe(2);
    expect(result.current.items[0]?.id).toBe("cart-1");

    expect(result.current.ingredients).toEqual(
      updatedIngredients
    );

    expect(
      serviceMocks.updateReservation
    ).toHaveBeenCalledWith("cart-1", {
      config: cartItem.config,
      quantity: 2,
    });
  });

  it("should remove reservation and update stock", async () => {
    serviceMocks.removeReservation.mockResolvedValueOnce(
      createApiResponse({
        item: null,
        items: [],
        ingredients: initialIngredients,
      })
    );

    const { result } = renderHook(() => useCart());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    let removed = false;

    await act(async () => {
      removed = await result.current.removeCartItem("cart-1");
    });

    expect(removed).toBe(true);
    expect(result.current.items).toEqual([]);

    expect(result.current.ingredients).toEqual(
      initialIngredients
    );

    expect(
      serviceMocks.removeReservation
    ).toHaveBeenCalledWith("cart-1");
  });

  it("should synchronize server clock offset", async () => {
    const serverTime = new Date(
      Date.now() + 90_000
    ).toISOString();

    serviceMocks.getReservations.mockResolvedValueOnce(
      createApiResponse({}, serverTime)
    );

    const { result } = renderHook(() => useCart());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.clockOffset).toBeGreaterThan(
      89_000
    );

    expect(result.current.getServerNow()).toBeGreaterThan(
      Date.now() + 89_000
    );
  });

  it("should clear the current error", async () => {
    serviceMocks.createReservation.mockRejectedValueOnce(
      new Error("Something went wrong.")
    );

    const { result } = renderHook(() => useCart());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.addToCart(
        cartItem.config,
        1
      );
    });

    expect(result.current.error).toBe(
      "Something went wrong."
    );

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });
});
