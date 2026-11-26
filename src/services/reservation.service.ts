
import type {
  AddToCartRequest,
  CartItem,
} from "../types/cart.types.ts";

import type { Ingredient } from "../types/menu.types";
import type { MenuConfig } from "../utils/validation/validation.types";

export interface ReservationApiData {
  item?: CartItem | null;
  items: CartItem[];
  ingredients: Ingredient[];
}

export interface ReservationApiResponse {
  success: boolean;
  data: ReservationApiData;
  message?: string;
  version?: number;
  serverTime: string;
}

export interface UpdateReservationRequest {
  config: MenuConfig;
  quantity: number;
}

export interface ReservationServiceError extends Error {
  status: number;
}

const isRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

const createServiceError = (
  message: string,
  status: number
): ReservationServiceError => {
  const error = new Error(message) as ReservationServiceError;

  error.name = "ReservationServiceError";
  error.status = status;

  return error;
};

export const isReservationServiceError = (
  error: unknown
): error is ReservationServiceError => {
  return (
    error instanceof Error &&
    error.name === "ReservationServiceError" &&
    "status" in error &&
    typeof error.status === "number"
  );
};

const requestReservationApi = async (
  url: string,
  options?: RequestInit
): Promise<ReservationApiResponse> => {
  let response: Response;

  try {
    response = await fetch(url, options);
  } catch {
    throw createServiceError(
      "Unable to connect to reservation service.",
      0
    );
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw createServiceError(
      "Invalid response received from reservation service.",
      response.status
    );
  }

  if (!isRecord(payload)) {
    throw createServiceError(
      "Invalid response received from reservation service.",
      response.status
    );
  }

  if (!response.ok || payload.success !== true) {
    const message =
      typeof payload.message === "string"
        ? payload.message
        : "Reservation request failed.";

    throw createServiceError(message, response.status);
  }

  if (!isRecord(payload.data)) {
    throw createServiceError(
      "Invalid reservation response data.",
      response.status
    );
  }

  return payload as unknown as ReservationApiResponse;
};

// GET /api/reservations
export const getReservations =
  async (): Promise<ReservationApiResponse> => {
    return requestReservationApi("/api/reservations");
  };

const cartVersionHeader = (
  cartVersion?: number | null,
): Record<string, string> => {
  if (typeof cartVersion !== "number") return {};

  return { "x-cart-version": String(cartVersion) };
};

// POST /api/reservations
export const createReservation = async (
  input: AddToCartRequest,
  cartVersion?: number | null,
): Promise<ReservationApiResponse> => {
  return requestReservationApi("/api/reservations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...cartVersionHeader(cartVersion),
    },
    body: JSON.stringify(input),
  });
};

// PATCH /api/reservations/:id
export const updateReservation = async (
  itemId: string,
  input: UpdateReservationRequest,
  cartVersion?: number | null,
): Promise<ReservationApiResponse> => {
  return requestReservationApi(
    `/api/reservations/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...cartVersionHeader(cartVersion),
      },
      body: JSON.stringify(input),
    }
  );
};

// DELETE /api/reservations/:id
export const removeReservation = async (
  itemId: string,
  cartVersion?: number | null,
): Promise<ReservationApiResponse> => {
  const headers = cartVersionHeader(cartVersion);

  return requestReservationApi(
    `/api/reservations/${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",
      ...(Object.keys(headers).length > 0 ? { headers } : {}),
    }
  );
};
