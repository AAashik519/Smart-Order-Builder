
import fixtures from "../data/fixtures.json";

import type { Ingredient, Menu } from "../types/menu.types";
import type {
  CartItem,
  AddToCartRequest,
} from "../types/cart.types.ts";

import type {
  MenuConfig,
} from "../utils/validation/validation.types";

import type {
  Order,
  PaymentMethod,
} from "../types/order.types";

import type {
  PriceBreakdown,
} from "../utils/pricing/pricing.types";

import { getIngredientRequirements } from "../utils/stock/stock";

import {
  createReservation,
  type CreateReservationResult,
  type ReservationManagerState,
} from "../utils/cart/reservation-manager";

import { editReservation } from "../utils/cart/reservation-edit";
import { expireReservations } from "../utils/cart/reservation-lifecycle";
import { removeCartItem } from "../utils/cart/remove-cart-item";
import { createOrder } from "../utils/checkout/create-order";

import {
  getOrders,
  getPersistedOrderByIdempotencyKey,
  savePersistedOrder,
  resetOrderStorage,
} from "./order-storage";

interface StoreEditInput {
  itemId: string;
  config: MenuConfig;
  quantity: number;
}

export type StoreReservationResult =
  CreateReservationResult & {
    replayed: boolean;
  };

export interface CheckoutStoreInput {
  idempotencyKey: string;
  orderId: string;
  paymentMethod: PaymentMethod;
  breakdown: PriceBreakdown;
}

export interface CheckoutStoreSuccess {
  success: true;
  order: Order;
  state: ReservationManagerState;
  replayed: boolean;
}

export interface CheckoutStoreFailure {
  success: false;
  message: string;
  state: ReservationManagerState;
  replayed: false;
}

export type CheckoutStoreResult =
  | CheckoutStoreSuccess
  | CheckoutStoreFailure;

const menu = fixtures.menu as unknown as Menu;

const initialIngredients =
  fixtures.ingredients as Ingredient[];

const createInitialState = (): ReservationManagerState => ({
  ingredients: structuredClone(initialIngredients),
  items: [],
});

let reservationState = createInitialState();
let cartVersion = 1;
let reservationsHydrated = false;

const RESERVATION_STORAGE_KEY = "smart-order-builder:reservations:v1";

const reservationStorage = (): Storage | null => {
  try {
    if (typeof localStorage === "undefined") return null;

    return localStorage;
  } catch {
    return null;
  }
};

const persistReservations = (): void => {
  const store = reservationStorage();

  if (!store) return;

  store.setItem(
    RESERVATION_STORAGE_KEY,
    JSON.stringify({
      version: cartVersion,
      ingredients: reservationState.ingredients,
      items: reservationState.items,
    }),
  );
};

const hydrateReservations = (): void => {
  if (reservationsHydrated) return;

  reservationsHydrated = true;
  const store = reservationStorage();
  const raw = store?.getItem(RESERVATION_STORAGE_KEY);

  if (!raw) return;

  try {
    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("ingredients" in parsed) ||
      !("items" in parsed) ||
      !("version" in parsed) ||
      !Array.isArray(parsed.ingredients) ||
      !Array.isArray(parsed.items) ||
      typeof parsed.version !== "number"
    ) {
      return;
    }

    reservationState = {
      ingredients: parsed.ingredients as Ingredient[],
      items: parsed.items as CartItem[],
    };
    cartVersion = parsed.version;
  } catch {
    // Ignore a broken saved cart and keep the empty one.
  }
};

const commitReservationState = (
  state: ReservationManagerState,
): void => {
  if (state === reservationState) return;

  reservationState = state;
  cartVersion += 1;
  persistReservations();
};

export const getCartVersion = (): number => {
  hydrateReservations();

  return cartVersion;
};

export const isStaleCartVersion = (expected: unknown): boolean => {
  if (typeof expected !== "number" || !Number.isInteger(expected)) {
    return false;
  }

  hydrateReservations();

  return expected !== cartVersion;
};

const idempotencyRecords = new Map<
  string,
  CreateReservationResult
>();

const checkoutRecords = new Map<string, Order>();

const cloneState = (
  state: ReservationManagerState
): ReservationManagerState => structuredClone(state);

const expireCurrentReservations = (
  serverTime: string
): void => {
  const result = expireReservations(
    reservationState,
    serverTime
  );

  if (result.expiredIds.length === 0) return;

  commitReservationState(result.state);
};

export const getReservationStore = (
  serverTime: string
): ReservationManagerState => {
  hydrateReservations();
  expireCurrentReservations(serverTime);

  return cloneState(reservationState);
};

export const createReservationInStore = (
  input: AddToCartRequest,
  serverTime: string
): StoreReservationResult => {
  hydrateReservations();
  const existingRecord = idempotencyRecords.get(
    input.idempotencyKey
  );

  if (existingRecord) {
    return {
      ...existingRecord,
      state: cloneState(reservationState),
      item: existingRecord.item
        ? structuredClone(existingRecord.item)
        : undefined,
      message: existingRecord.success
        ? "Reservation already exists."
        : existingRecord.message,
      replayed: true,
    };
  }

  const existingItem = reservationState.items.find(
    (item) =>
      item.reservationId === input.idempotencyKey
  );

  if (existingItem) {
    return {
      success: true,
      state: cloneState(reservationState),
      item: structuredClone(existingItem),
      message: "Reservation already exists.",
      replayed: true,
    };
  }

  expireCurrentReservations(serverTime);

  const requirements = getIngredientRequirements(
    input.config,
    menu.groups,
    input.quantity
  );

  const result = createReservation(
    {
      ...input,
      requirements,
    },
    reservationState,
    serverTime
  );

  if (result.success) {
    commitReservationState(result.state);
  }

  idempotencyRecords.set(
    input.idempotencyKey,
    result
  );

  return {
    ...result,
    state: cloneState(result.state),
    item: result.item
      ? structuredClone(result.item)
      : undefined,
    replayed: false,
  };
};

export const editReservationInStore = (
  input: StoreEditInput,
  serverTime: string
) => {
  hydrateReservations();
  expireCurrentReservations(serverTime);

  const requirements = getIngredientRequirements(
    input.config,
    menu.groups,
    input.quantity
  );

  const result = editReservation(
    {
      ...input,
      requirements,
    },
    reservationState,
    serverTime
  );

  commitReservationState(result.state);

  return {
    ...result,
    state: cloneState(result.state),
    item: result.item
      ? structuredClone(result.item)
      : undefined,
  };
};

export const removeReservationFromStore = (
  itemId: string,
  serverTime: string
) => {
  hydrateReservations();
  expireCurrentReservations(serverTime);

  const result = removeCartItem(
    itemId,
    reservationState
  );

  commitReservationState(result.state);

  return {
    ...result,
    state: cloneState(result.state),
  };
};

// Get orders from persistent order storage.
export const getOrderStore = (): Order[] => {
  return getOrders();
};

export const allocateOrderId = (): string => {
  const numbers = getOrders().map((order) => {
    const match = /^ORD-(\d+)$/.exec(order.id);

    return match ? Number(match[1]) : 0;
  });

  const next = Math.max(1000, ...numbers) + 1;

  return `ORD-${next}`;
};

// Find checkout by idempotency key.
export const getCheckoutByIdempotencyKey = (
  idempotencyKey: string
): Order | null => {
  const memoryOrder = checkoutRecords.get(idempotencyKey);

  if (memoryOrder) {
    return structuredClone(memoryOrder);
  }

  return getPersistedOrderByIdempotencyKey(idempotencyKey);
};

// Complete checkout.
// Active reservations are consumed, never released.
export const checkoutReservationsInStore = (
  input: CheckoutStoreInput,
  serverTime: string
): CheckoutStoreResult => {
  hydrateReservations();
  const existingOrder = getCheckoutByIdempotencyKey(
    input.idempotencyKey
  );

  if (existingOrder) {
    return {
      success: true,
      order: existingOrder,
      state: cloneState(reservationState),
      replayed: true,
    };
  }

  if (!input.idempotencyKey.trim()) {
    return {
      success: false,
      message: "Invalid checkout idempotency key.",
      state: cloneState(reservationState),
      replayed: false,
    };
  }

  expireCurrentReservations(serverTime);

  const result = createOrder({
    orderId: input.orderId,
    items: reservationState.items,
    paymentMethod: input.paymentMethod,
    breakdown: input.breakdown,
    createdAt: serverTime,
  });

  if (result.success === false) {
    return {
      success: false,
      message: result.message,
      state: cloneState(reservationState),
      replayed: false,
    };
  }

  const persistedOrder = savePersistedOrder(
    input.idempotencyKey,
    result.order
  );

  // Consume reserved stock.
  // Do not call releaseIngredients here.
  commitReservationState({
    ...reservationState,
    items: reservationState.items.filter(
      (item: CartItem) => item.status !== "active"
    ),
  });

  checkoutRecords.set(
    input.idempotencyKey,
    persistedOrder
  );

  return {
    success: true,
    order: structuredClone(persistedOrder),
    state: cloneState(reservationState),
    replayed: false,
  };
};

export const resetReservationStore = (): void => {
  reservationsHydrated = true;
  cartVersion = 1;
  reservationState = createInitialState();
  reservationStorage()?.removeItem(RESERVATION_STORAGE_KEY);

  idempotencyRecords.clear();
  checkoutRecords.clear();

  resetOrderStorage();
};
