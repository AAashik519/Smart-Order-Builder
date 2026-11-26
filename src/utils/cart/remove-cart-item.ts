
import type { ReservationManagerState } from "./reservation-manager";

import { releaseIngredients } from "./reservation";

export interface RemoveCartItemResult {
  success: boolean;
  state: ReservationManagerState;
  message?: string;
}

export const removeCartItem = (
  itemId: string,
  state: ReservationManagerState
): RemoveCartItemResult => {
  const existingItem = state.items.find(
    (item) => item.id === itemId
  );

  if (!existingItem) {
    return {
      success: false,
      state,
      message: "Cart item not found.",
    };
  }

  const updatedIngredients =
    existingItem.status === "active"
      ? releaseIngredients(
          existingItem.allocation,
          state.ingredients
        )
      : state.ingredients;

  const updatedItems = state.items.filter(
    (item) => item.id !== itemId
  );

  return {
    success: true,
    state: {
      ingredients: updatedIngredients,
      items: updatedItems,
    },
  };
};
