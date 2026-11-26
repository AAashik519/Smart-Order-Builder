
import type { MenuConfig } from "../validation/validation.types";
import type { IngredientRequirement } from "../stock/stock.types";
 
import type { ReservationManagerState } from "./reservation-manager";

import { reserveIngredients, releaseIngredients } from "./reservation";
import { formatShortages } from "../stock/stock";
import { lineQuantityError } from "./line-quantity";
import { expireReservations } from "./reservation-lifecycle";
import type { CartItem } from "../../types/cart.types.ts";

export interface EditReservationInput {
  itemId: string;
  config: MenuConfig;
  quantity: number;
  requirements: IngredientRequirement[];
}

export interface EditReservationResult {
  success: boolean;
  state: ReservationManagerState;
  item?: CartItem;
  message?: string;
}

export const editReservation = (
  input: EditReservationInput,
  state: ReservationManagerState,
  serverTime: string
): EditReservationResult => {
  const quantityError = lineQuantityError(input.quantity);

  if (quantityError) {
    return {
      success: false,
      state,
      message: quantityError,
    };
  }

  const lifecycleResult = expireReservations(state, serverTime);
  const currentState = lifecycleResult.state;

  const existingItem = currentState.items.find(
    (item) => item.id === input.itemId
  );

  if (!existingItem) {
    return {
      success: false,
      state: currentState,
      message: "Cart item not found.",
    };
  }

  if (existingItem.status === "expired") {
    return {
      success: false,
      state: currentState,
      item: existingItem,
      message: "Expired reservation cannot be edited.",
    };
  }

  const releasedIngredients = releaseIngredients(
    existingItem.allocation,
    currentState.ingredients
  );

  const reservation = reserveIngredients(
    input.requirements,
    releasedIngredients
  );

  if (!reservation.success) {
    return {
      success: false,
      state: currentState,
      item: existingItem,
      message: formatShortages(reservation.shortages),
    };
  }

  const updatedItem: CartItem = {
    ...existingItem,
    config: input.config,
    quantity: input.quantity,
    allocation: reservation.allocation,
  };

  const updatedItems = currentState.items.map((item) =>
    item.id === existingItem.id ? updatedItem : item
  );

  return {
    success: true,
    state: {
      ingredients: reservation.ingredients,
      items: updatedItems,
    },
    item: updatedItem,
  };
};
