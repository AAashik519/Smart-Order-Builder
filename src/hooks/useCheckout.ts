
import { useCallback, useRef, useState } from "react";

import {
  checkoutOrder,
  type CheckoutResponse,
} from "../services/checkout.service";

import type { PaymentMethod } from "../types/order.types.ts";

interface UseCheckoutOptions {
  onSuccess?: (response: CheckoutResponse) => void;
  onCartConflict?: () => void;
}

interface UseCheckoutReturn {
  order: CheckoutResponse["data"]["order"] | null;
  isCheckingOut: boolean;
  error: string | null;
  checkout: (
    paymentMethod: PaymentMethod,
    couponCode?: string | null,
    cartVersion?: number | null,
  ) => Promise<CheckoutResponse | null>;
  resetCheckout: () => void;
}

const createIdempotencyKey = (): string => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export const useCheckout = (
  options: UseCheckoutOptions = {},
): UseCheckoutReturn => {
  const { onSuccess, onCartConflict } = options;

  const [order, setOrder] = useState<
    CheckoutResponse["data"]["order"] | null
  >(null);

  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const idempotencyKeyRef = useRef<string | null>(null);
  const requestInProgressRef = useRef(false);

  const checkout = useCallback(
    async (
      paymentMethod: PaymentMethod,
      couponCode?: string | null,
      cartVersion?: number | null,
    ): Promise<CheckoutResponse | null> => {
      if (requestInProgressRef.current) {
        return null;
      }

      requestInProgressRef.current = true;
      setIsCheckingOut(true);
      setError(null);

      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = createIdempotencyKey();
      }

      try {
        const response = await checkoutOrder({
          idempotencyKey: idempotencyKeyRef.current,
          paymentMethod,
          couponCode: couponCode?.trim() || null,
          ...(typeof cartVersion === "number" ? { cartVersion } : {}),
        });

        setOrder(response.data.order);
        idempotencyKeyRef.current = null;

        onSuccess?.(response);

        return response;
      } catch (checkoutError: unknown) {
        const message =
          checkoutError instanceof Error
            ? checkoutError.message
            : "Checkout failed. Please try again.";

        setError(message);

        if (message.includes("another tab")) {
          onCartConflict?.();
        }

        // Retain the key for safe retry.
        return null;
      } finally {
        requestInProgressRef.current = false;
        setIsCheckingOut(false);
      }
    },
    [onSuccess, onCartConflict],
  );

  const resetCheckout = useCallback(() => {
    if (requestInProgressRef.current) {
      return;
    }

    setOrder(null);
    setError(null);
    idempotencyKeyRef.current = null;
  }, []);

  return {
    order,
    isCheckingOut,
    error,
    checkout,
    resetCheckout,
  };
};
