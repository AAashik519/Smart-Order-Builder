
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { CartItem } from "../types/cart.types.ts";
import type { Ingredient } from "../types/menu.types";
import type { MenuConfig } from "../utils/validation/validation.types";

import {
  getReservations,
  createReservation,
  updateReservation,
  removeReservation,
} from "../services/reservation.service";

import {
  calculateServerTimeOffset,
  getServerNow as calculateServerNow,
} from "../utils/cart/server-clock";

export interface UseCartReturn {
  items: CartItem[];
  ingredients: Ingredient[];
  isLoading: boolean;
  isMutating: boolean;
  error: string | null;
  clockOffset: number;
  cartVersion: number | null;

  loadCart: () => Promise<void>;

  addToCart: (
    config: MenuConfig,
    quantity: number
  ) => Promise<CartItem | null>;

  updateCartItem: (
    itemId: string,
    config: MenuConfig,
    quantity: number
  ) => Promise<CartItem | null>;

  removeCartItem: (itemId: string) => Promise<boolean>;

  getServerNow: () => number;

  clearError: () => void;
}

const getErrorMessage = (error: unknown): string => {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
};

export const useCart = (): UseCartReturn => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [cartVersion, setCartVersion] = useState<number | null>(null);

  const mountedRef = useRef(true);
  const mutationLockRef = useRef(false);
  const requestSequenceRef = useRef(0);
  const clockOffsetRef = useRef(0);

  // Synchronize client clock with server clock.
  const syncServerClock = useCallback(
    (serverTime: string): void => {
      try {
        const offset = calculateServerTimeOffset(serverTime);

        clockOffsetRef.current = offset;

        if (mountedRef.current) {
          setClockOffset(offset);
        }
      } catch {
        // Keep the previous clock offset if server time is invalid.
      }
    },
    []
  );

  // Update cart state using the latest server response.
  const applyServerResponse = useCallback(
    (response: {
      data: {
        items: CartItem[];
        ingredients: Ingredient[];
      };
      version?: number;
      serverTime: string;
    }): void => {
      syncServerClock(response.serverTime);

      if (!mountedRef.current) {
        return;
      }

      setItems(response.data.items);
      setIngredients(response.data.ingredients);

      if (typeof response.version === "number") {
        setCartVersion(response.version);
      }
    },
    [syncServerClock]
  );

  // Load current reservations.
  const loadCart = useCallback(async (): Promise<void> => {
    if (mountedRef.current) {
      setIsLoading(true);
      setError(null);
    }

    try {
      const response = await getReservations();

      applyServerResponse(response);
    } catch (requestError) {
      if (mountedRef.current) {
        setError(getErrorMessage(requestError));
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [applyServerResponse]);

  const reloadAfterConflict = useCallback(
    async (message: string): Promise<void> => {
      if (!message.includes("another tab")) return;

      try {
        const response = await getReservations();

        applyServerResponse(response);
      } catch {
        // Keep the conflict message from the failed save.
      }
    },
    [applyServerResponse],
  );

  // Add a new reservation.
  const addToCart = useCallback(
    async (
      config: MenuConfig,
      quantity: number
    ): Promise<CartItem | null> => {
      // Prevent rapid duplicate clicks from creating multiple requests.
      if (mutationLockRef.current) {
        return null;
      }

      mutationLockRef.current = true;

      if (mountedRef.current) {
        setIsMutating(true);
        setError(null);
      }

      requestSequenceRef.current += 1;

      const idempotencyKey =
        `reservation-${Date.now()}-${requestSequenceRef.current}`;

      try {
        const reservationInput = {
          idempotencyKey,
          config,
          quantity,
        };

        const response = typeof cartVersion === "number"
          ? await createReservation(reservationInput, cartVersion)
          : await createReservation(reservationInput);

        applyServerResponse(response);

        return response.data.item ?? null;
      } catch (requestError) {
        const message = getErrorMessage(requestError);

        await reloadAfterConflict(message);

        if (mountedRef.current) {
          setError(message);
        }

        return null;
      } finally {
        mutationLockRef.current = false;

        if (mountedRef.current) {
          setIsMutating(false);
        }
      }
    },
    [applyServerResponse, cartVersion, reloadAfterConflict]
  );

  // Update an existing reservation.
  const updateCartItem = useCallback(
    async (
      itemId: string,
      config: MenuConfig,
      quantity: number
    ): Promise<CartItem | null> => {
      if (mutationLockRef.current) {
        return null;
      }

      mutationLockRef.current = true;

      if (mountedRef.current) {
        setIsMutating(true);
        setError(null);
      }

      try {
        const reservationInput = {
          config,
          quantity,
        };

        const response = typeof cartVersion === "number"
          ? await updateReservation(itemId, reservationInput, cartVersion)
          : await updateReservation(itemId, reservationInput);

        applyServerResponse(response);

        return response.data.item ?? null;
      } catch (requestError) {
        const message = getErrorMessage(requestError);

        await reloadAfterConflict(message);

        if (mountedRef.current) {
          setError(message);
        }

        return null;
      } finally {
        mutationLockRef.current = false;

        if (mountedRef.current) {
          setIsMutating(false);
        }
      }
    },
    [applyServerResponse, cartVersion, reloadAfterConflict]
  );

  // Remove an existing reservation.
  const removeCartItem = useCallback(
    async (itemId: string): Promise<boolean> => {
      if (mutationLockRef.current) {
        return false;
      }

      mutationLockRef.current = true;

      if (mountedRef.current) {
        setIsMutating(true);
        setError(null);
      }

      try {
        const response = typeof cartVersion === "number"
          ? await removeReservation(itemId, cartVersion)
          : await removeReservation(itemId);

        applyServerResponse(response);

        return true;
      } catch (requestError) {
        const message = getErrorMessage(requestError);

        await reloadAfterConflict(message);

        if (mountedRef.current) {
          setError(message);
        }

        return false;
      } finally {
        mutationLockRef.current = false;

        if (mountedRef.current) {
          setIsMutating(false);
        }
      }
    },
    [applyServerResponse, cartVersion, reloadAfterConflict]
  );

  // Calculate the current server timestamp.
  const getServerNow = useCallback((): number => {
    return calculateServerNow(clockOffsetRef.current);
  }, []);

  // Clear displayed error.
  const clearError = useCallback((): void => {
    setError(null);
  }, []);

  // Load cart when the hook mounts.
  useEffect(() => {
    mountedRef.current = true;

    void loadCart();

    return () => {
      mountedRef.current = false;
    };
  }, [loadCart]);

  return {
    items,
    ingredients,
    isLoading,
    isMutating,
    error,
    clockOffset,
    cartVersion,
    loadCart,
    addToCart,
    updateCartItem,
    removeCartItem,
    getServerNow,
    clearError,
  };
};
