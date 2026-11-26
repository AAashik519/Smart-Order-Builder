
import type { Ingredient } from "../../types/menu.types";
import type { MenuConfig } from "../validation/validation.types";
import type { IngredientRequirement } from "../stock/stock.types";
 
import { reserveIngredients } from "./reservation";
import { formatShortages } from "../stock/stock";
import { lineQuantityError } from "./line-quantity";
import type { CartItem } from "../../types/cart.types.ts";

export interface CreateReservationInput {
  idempotencyKey: string;
  config: MenuConfig;
  quantity: number;
  requirements: IngredientRequirement[];
}

export interface ReservationManagerState {
  ingredients: Ingredient[];
  items: CartItem[];
}

export interface CreateReservationResult {
  success: boolean;
  state: ReservationManagerState;
  item?: CartItem;
  message?: string;
}

export const createReservation = (
  input: CreateReservationInput,
  state: ReservationManagerState,
  serverTime: string
): CreateReservationResult => {
  const existingItem = state.items.find(
    (item) => item.reservationId === input.idempotencyKey
  );

  if (existingItem) {
    return {
      success: true,
      state,
      item: existingItem,
      message: "Reservation already exists.",
    };
  }

  const quantityError = lineQuantityError(input.quantity);

  if (!input.idempotencyKey.trim() || quantityError) {
    return {
      success: false,
      state,
      message: quantityError ?? "Invalid reservation request.",
    };
  }

  const reservation = reserveIngredients(
    input.requirements,
    state.ingredients
  );

  if (!reservation.success) {
    return {
      success: false,
      state,
      message: formatShortages(reservation.shortages),
    };
  }

  const createdAt = new Date(serverTime);

  if (Number.isNaN(createdAt.getTime())) {
    return {
      success: false,
      state,
      message: "Invalid server time.",
    };
  }

  const item: CartItem = {
    id: `cart-${input.idempotencyKey}`,
    reservationId: input.idempotencyKey,
    config: input.config,
    quantity: input.quantity,
    allocation: reservation.allocation,
    status: "active",
    expiresAt: new Date(
      createdAt.getTime() + 5 * 60 * 1000
    ).toISOString(),
  };

  return {
    success: true,
    state: {
      ingredients: reservation.ingredients,
      items: [...state.items, item],
    },
    item,
  };
};
