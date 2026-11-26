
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

import { handlers } from "./handlers";
import { resetReservationStore } from "./reservation-store";

const server = setupServer(...handlers);

interface ReservationApiResponse {
  success: boolean;
  data: {
    item?: {
      id: string;
      quantity?: number;
      expiresAt?: string;
    } | null;

    items: Array<{
      id: string;
      quantity?: number;
      status?: string;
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

interface IngredientsApiResponse {
  success: boolean;
  data: Array<{
    id: string;
    name: string;
    stock: number;
  }>;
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

const createRequest = (
  idempotencyKey: string,
  quantity: number
) => ({
  idempotencyKey,
  config: createValidConfig(),
  quantity,
});

const sendReservationRequest = async (
  body: ReturnType<typeof createRequest>
): Promise<Response> => {
  return fetch("http://localhost/api/reservations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
};

const getReservations = async (): Promise<Response> => {
  return fetch("http://localhost/api/reservations");
};

const getIngredients = async (): Promise<Response> => {
  return fetch("http://localhost/api/ingredients");
};

const updateReservation = async (
  itemId: string,
  config: MenuConfig,
  quantity: number
): Promise<Response> => {
  return fetch(
    `http://localhost/api/reservations/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        config,
        quantity,
      }),
    }
  );
};

const deleteReservation = async (
  itemId: string
): Promise<Response> => {
  return fetch(
    `http://localhost/api/reservations/${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",
    }
  );
};

describe("Reservation API", () => {
  beforeAll(() => {
    server.listen();
  });

  beforeEach(() => {
    resetReservationStore();
  });

  afterAll(() => {
    server.close();
  });

  // -----------------------------------------
  // POST /api/reservations
  // -----------------------------------------

  describe("POST /api/reservations", () => {
    it("should create reservation and reserve ingredients", async () => {
      const response = await sendReservationRequest(
        createRequest("request-1", 1)
      );

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(201);
      expect(result.success).toBe(true);
      expect(result.data.item).not.toBeNull();
      expect(result.data.items).toHaveLength(1);
      expect(result.serverTime).toBeTruthy();

      const initialEggStock = fixtures.ingredients.find(
        (item) => item.id === "egg"
      )?.stock;

      const remainingEggStock = result.data.ingredients.find(
        (item) => item.id === "egg"
      )?.stock;

      expect(remainingEggStock).toBeDefined();

      expect(remainingEggStock).toBeLessThan(
        initialEggStock ?? 0
      );
    });

    it("should prevent duplicate reservation using the same idempotency key", async () => {
      const request = createRequest("request-duplicate", 1);

      const firstResponse =
        await sendReservationRequest(request);

      const firstResult =
        (await firstResponse.json()) as ReservationApiResponse;

      const secondResponse =
        await sendReservationRequest(request);

      const secondResult =
        (await secondResponse.json()) as ReservationApiResponse;

      expect(firstResponse.status).toBe(201);
      expect(secondResponse.status).toBe(200);

      expect(secondResult.success).toBe(true);

      expect(secondResult.data.item?.id).toBe(
        firstResult.data.item?.id
      );

      expect(secondResult.data.items).toHaveLength(1);

      expect(secondResult.data.ingredients).toEqual(
        firstResult.data.ingredients
      );
    });

    it("should reject reservation when stock is insufficient", async () => {
      const response = await sendReservationRequest({
        idempotencyKey: "request-shortage",
        config: {
          bread: { toast: 1 },
          eggs: { fried: 6 },
          protein: { sausage: 1 },
        },
        quantity: 3,
      });

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(409);
      expect(result.success).toBe(false);

      expect(result.message?.startsWith("Short:")).toBe(true);

      expect(result.data.items).toHaveLength(0);

      expect(result.data.ingredients).toEqual(
        fixtures.ingredients
      );
    });

    it("should reject invalid reservation payload", async () => {
      const response = await fetch(
        "http://localhost/api/reservations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            idempotencyKey: "",
            config: {},
            quantity: 0,
          }),
        }
      );

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.message).toBe(
        "Invalid reservation request."
      );
    });
  });

  // -----------------------------------------
  // GET /api/reservations
  // -----------------------------------------

  describe("GET /api/reservations", () => {
    it("should return empty cart and initial stock", async () => {
      const response = await getReservations();

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.items).toHaveLength(0);

      expect(result.data.ingredients).toEqual(
        fixtures.ingredients
      );

      expect(result.serverTime).toBeTruthy();
    });

    it("should return existing reservations and updated stock", async () => {
      await sendReservationRequest(
        createRequest("request-get-1", 1)
      );

      const response = await getReservations();

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.items).toHaveLength(1);

      const initialEggStock = fixtures.ingredients.find(
        (item) => item.id === "egg"
      )?.stock;

      const remainingEggStock = result.data.ingredients.find(
        (item) => item.id === "egg"
      )?.stock;

      expect(remainingEggStock).toBeLessThan(
        initialEggStock ?? 0
      );
    });
  });

  // -----------------------------------------
  // GET /api/ingredients
  // -----------------------------------------

  describe("GET /api/ingredients", () => {
    it("should return initial available ingredients", async () => {
      const response = await getIngredients();

      const result =
        (await response.json()) as IngredientsApiResponse;

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);

      expect(result.data).toEqual(fixtures.ingredients);
      expect(result.serverTime).toBeTruthy();
    });

    it("should return updated stock after reservation", async () => {
      await sendReservationRequest(
        createRequest("request-ingredients-1", 1)
      );

      const response = await getIngredients();

      const result =
        (await response.json()) as IngredientsApiResponse;

      expect(response.status).toBe(200);

      const initialEggStock = fixtures.ingredients.find(
        (item) => item.id === "egg"
      )?.stock;

      const remainingEggStock = result.data.find(
        (item) => item.id === "egg"
      )?.stock;

      expect(remainingEggStock).toBeLessThan(
        initialEggStock ?? 0
      );
    });
  });

  // -----------------------------------------
  // PATCH /api/reservations/:id
  // -----------------------------------------

  describe("PATCH /api/reservations/:id", () => {
    it("should update reservation and replace stock allocation", async () => {
      const createResponse = await sendReservationRequest(
        createRequest("request-edit-1", 1)
      );

      const createResult =
        (await createResponse.json()) as ReservationApiResponse;

      const itemId = createResult.data.item?.id;

      expect(itemId).toBeTruthy();

      const originalExpiry = createResult.data.item?.expiresAt;

      const response = await updateReservation(
        itemId!,
        createValidConfig(),
        2
      );

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.item?.quantity).toBe(2);
      expect(result.data.items).toHaveLength(1);

      expect(result.data.item?.expiresAt).toBe(
        originalExpiry
      );

      const previousEggStock =
        createResult.data.ingredients.find(
          (item) => item.id === "egg"
        )?.stock;

      const updatedEggStock =
        result.data.ingredients.find(
          (item) => item.id === "egg"
        )?.stock;

      expect(updatedEggStock).toBeLessThan(
        previousEggStock ?? 0
      );
    });

    it("should preserve old reservation when new stock is insufficient", async () => {
      const createResponse = await sendReservationRequest(
        createRequest("request-edit-shortage", 1)
      );

      const createResult =
        (await createResponse.json()) as ReservationApiResponse;

      const itemId = createResult.data.item?.id;

      expect(itemId).toBeTruthy();

      const response = await updateReservation(
        itemId!,
        {
          bread: { toast: 1 },
          eggs: { omelette: 6 },
          protein: { sausage: 1 },
        },
        3,
      );

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(409);
      expect(result.success).toBe(false);

      expect(result.message?.startsWith("Short:")).toBe(true);

      expect(result.data.items).toEqual(
        createResult.data.items
      );

      expect(result.data.ingredients).toEqual(
        createResult.data.ingredients
      );
    });

    it("should return 404 when reservation does not exist", async () => {
      const response = await updateReservation(
        "unknown-item",
        createValidConfig(),
        1
      );

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(404);
      expect(result.success).toBe(false);

      expect(result.message).toBe("Cart item not found.");
    });

    it("should reject invalid quantity", async () => {
      const response = await updateReservation(
        "cart-1",
        createValidConfig(),
        0
      );

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);

      expect(result.message).toBe(
        "Invalid reservation request."
      );
    });
  });

  // -----------------------------------------
  // DELETE /api/reservations/:id
  // -----------------------------------------

  describe("DELETE /api/reservations/:id", () => {
    it("should remove active reservation and release stock", async () => {
      const createResponse = await sendReservationRequest(
        createRequest("request-delete-1", 1)
      );

      const createResult =
        (await createResponse.json()) as ReservationApiResponse;

      const itemId = createResult.data.item?.id;

      expect(itemId).toBeTruthy();

      const reservedEggStock =
        createResult.data.ingredients.find(
          (item) => item.id === "egg"
        )?.stock;

      const deleteResponse = await deleteReservation(itemId!);

      const deleteResult =
        (await deleteResponse.json()) as ReservationApiResponse;

      expect(deleteResponse.status).toBe(200);
      expect(deleteResult.success).toBe(true);
      expect(deleteResult.data.items).toHaveLength(0);

      const restoredEggStock =
        deleteResult.data.ingredients.find(
          (item) => item.id === "egg"
        )?.stock;

      expect(restoredEggStock).toBeGreaterThan(
        reservedEggStock ?? 0
      );

      expect(deleteResult.data.ingredients).toEqual(
        fixtures.ingredients
      );
    });

    it("should return 404 when reservation does not exist", async () => {
      const response = await deleteReservation("unknown-item");

      const result =
        (await response.json()) as ReservationApiResponse;

      expect(response.status).toBe(404);
      expect(result.success).toBe(false);

      expect(result.message).toBe("Cart item not found.");
    });

    it("should not release stock twice when deleting the same item again", async () => {
      const createResponse = await sendReservationRequest(
        createRequest("request-delete-duplicate", 1)
      );

      const createResult =
        (await createResponse.json()) as ReservationApiResponse;

      const itemId = createResult.data.item?.id;

      expect(itemId).toBeTruthy();

      const firstDeleteResponse =
        await deleteReservation(itemId!);

      const firstDeleteResult =
        (await firstDeleteResponse.json()) as ReservationApiResponse;

      expect(firstDeleteResponse.status).toBe(200);

      const secondDeleteResponse =
        await deleteReservation(itemId!);

      const secondDeleteResult =
        (await secondDeleteResponse.json()) as ReservationApiResponse;

      expect(secondDeleteResponse.status).toBe(404);
      expect(secondDeleteResult.success).toBe(false);

      expect(secondDeleteResult.data.ingredients).toEqual(
        firstDeleteResult.data.ingredients
      );
    });
  });

  describe("cart version", () => {
    it("rejects a stale save and keeps the reservation after refresh data is stored", async () => {
      const created = await sendReservationRequest(
        createRequest("request-version", 1),
      );
      const createdBody = (await created.json()) as ReservationApiResponse & {
        version?: number;
      };

      expect(created.status).toBe(201);
      expect(createdBody.version).toBe(2);

      const saved = localStorage.getItem("smart-order-builder:reservations:v1");

      expect(saved).toContain(createdBody.data.item?.id);

      const stale = await fetch("http://localhost/api/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-cart-version": "1",
        },
        body: JSON.stringify(createRequest("request-version-stale", 1)),
      });
      const staleBody = (await stale.json()) as ReservationApiResponse;

      expect(stale.status).toBe(409);
      expect(staleBody.message).toBe(
        "Cart changed in another tab. Reload and try again.",
      );
      expect(staleBody.data.items).toHaveLength(1);
    });
  });
});
