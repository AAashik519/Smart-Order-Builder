
import type { ReservationManagerState } from "./reservation-manager";
import { releaseIngredients } from "./reservation";

export interface ExpireReservationsResult {
  state: ReservationManagerState;
  expiredIds: string[];
}

export const expireReservations = (
  state: ReservationManagerState,
  serverTime: string
): ExpireReservationsResult => {
  const currentTime = new Date(serverTime).getTime();

  if (Number.isNaN(currentTime)) {
    return {
      state,
      expiredIds: [],
    };
  }

  const expiredItems = state.items.filter(
    (item) =>
      item.status === "active" &&
      new Date(item.expiresAt).getTime() <= currentTime
  );

  if (expiredItems.length === 0) {
    return {
      state,
      expiredIds: [],
    };
  }

  const expiredIds = expiredItems.map((item) => item.id);

  const releasedAllocation = expiredItems.flatMap(
    (item) => item.allocation
  );

  const updatedIngredients = releaseIngredients(
    releasedAllocation,
    state.ingredients
  );

  const expiredIdSet = new Set(expiredIds);

  const updatedItems = state.items.map((item) =>
    expiredIdSet.has(item.id)
      ? { ...item, status: "expired" as const }
      : item
  );

  return {
    state: {
      ingredients: updatedIngredients,
      items: updatedItems,
    },
    expiredIds,
  };
};
