
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type { CartItem } from "../types/cart.types.ts";
import type { Ingredient } from "../types/menu.types";

import {
  createReservation,
  getReservations,
  updateReservation,
  removeReservation,
  isReservationServiceError,
} from "./reservation.service";

import type {
  ReservationApiResponse,
} from "./reservation.service";

const fetchMock = vi.fn<typeof fetch>();

const cartItem: CartItem = {
  id: "cart-1",
  reservationId: "request-1",
  config: {},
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

const ingredients: Ingredient[] = [
  {
    id: "egg",
    name: "Egg",
    stock: 8,
  },
];

const createApiResponse = (
  overrides?: Partial<ReservationApiResponse>
): ReservationApiResponse => ({
  success: true,
  data: {
    item: cartItem,
    items: [cartItem],
    ingredients,
  },
  serverTime: "2026-11-25T04:00:00.000Z",
  ...overrides,
});

const createMockResponse = (
  body: unknown,
  status = 200
): Response => {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
};

describe("Reservation Service", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("getReservations", () => {
    it("should fetch current reservations", async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(createApiResponse())
      );

      const result = await getReservations();

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/reservations",
        undefined
      );

      expect(result.success).toBe(true);
      expect(result.data.items).toHaveLength(1);
      expect(result.data.ingredients).toEqual(ingredients);
    });
  });

  describe("createReservation", () => {
    it("should create a reservation", async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(createApiResponse())
      );

      const input = {
        idempotencyKey: "request-1",
        config: {},
        quantity: 1,
      };

      const result = await createReservation(input);

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/reservations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(input),
        }
      );

      expect(result.success).toBe(true);
      expect(result.data.item?.id).toBe("cart-1");
    });

    it("should throw an error when stock is insufficient", async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(
          {
            success: false,
            message: "Insufficient ingredient stock.",
          },
          409
        )
      );

      const resultPromise = createReservation({
        idempotencyKey: "request-shortage",
        config: {},
        quantity: 100,
      });

      await expect(resultPromise).rejects.toMatchObject({
        name: "ReservationServiceError",
        status: 409,
        message: "Insufficient ingredient stock.",
      });
    });
  });

  describe("updateReservation", () => {
    it("should update an existing reservation", async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(createApiResponse())
      );

      const input = {
        config: {},
        quantity: 2,
      };

      const result = await updateReservation(
        "cart-1",
        input
      );

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/reservations/cart-1",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(input),
        }
      );

      expect(result.success).toBe(true);
      expect(result.data.item?.quantity).toBe(1);
    });

    it("should encode reservation ID in request URL", async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(createApiResponse())
      );

      await updateReservation("cart 1", {
        config: {},
        quantity: 1,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/reservations/cart%201",
        expect.any(Object)
      );
    });
  });

  describe("removeReservation", () => {
    it("should remove an existing reservation", async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse({
          success: true,
          data: {
            items: [],
            ingredients,
          },
          serverTime: "2026-11-25T04:00:00.000Z",
        })
      );

      const result = await removeReservation("cart-1");

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/reservations/cart-1",
        {
          method: "DELETE",
        }
      );

      expect(result.success).toBe(true);
      expect(result.data.items).toHaveLength(0);
    });

    it("should report when reservation does not exist", async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(
          {
            success: false,
            message: "Cart item not found.",
          },
          404
        )
      );

      const resultPromise = removeReservation("unknown-item");

      await expect(resultPromise).rejects.toMatchObject({
        name: "ReservationServiceError",
        status: 404,
        message: "Cart item not found.",
      });
    });
  });

  describe("error handling", () => {
    it("should identify reservation service errors", async () => {
      fetchMock.mockResolvedValueOnce(
        createMockResponse(
          {
            success: false,
            message: "Cart item not found.",
          },
          404
        )
      );

      let caughtError: unknown;

      try {
        await getReservations();
      } catch (error) {
        caughtError = error;
      }

      expect(isReservationServiceError(caughtError)).toBe(
        true
      );
    });

    it("should handle network errors", async () => {
      fetchMock.mockRejectedValueOnce(
        new Error("Network failure")
      );

      await expect(getReservations()).rejects.toMatchObject({
        name: "ReservationServiceError",
        status: 0,
        message: "Unable to connect to reservation service.",
      });
    });

    it("should handle invalid JSON response", async () => {
      fetchMock.mockResolvedValueOnce(
        new Response("invalid-json", {
          status: 200,
          headers: {
            "Content-Type": "application/json",
          },
        })
      );

      await expect(getReservations()).rejects.toMatchObject({
        name: "ReservationServiceError",
        status: 200,
        message:
          "Invalid response received from reservation service.",
      });
    });
  });
});
