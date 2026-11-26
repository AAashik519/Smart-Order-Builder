
import { useCallback, useEffect, useRef, useState } from "react";

import { priceService } from "../services/price.service";

import type {
  PricePreview,
} from "../services/price.service";

import type {
  PricingCartItem,
} from "../utils/pricing/pricing.types";

interface UsePricePreviewReturn {
  pricePreview: PricePreview | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export const usePricePreview = (
  cart: PricingCartItem[],
  couponCode = "",
): UsePricePreviewReturn => {
  const [pricePreview, setPricePreview] = useState<PricePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const requestIdRef = useRef(0);

  const retry = useCallback(() => {
    setRetryCount((previous) => previous + 1);
  }, []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (cart.length === 0) {
      setPricePreview(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const debounceTimer = setTimeout(async () => {
      try {
        const result = await priceService.getPrice(
          cart,
          couponCode.trim() || null,
        );

        if (requestId !== requestIdRef.current) return;

        setPricePreview(result);
        setError(null);
      } catch (error) {
        if (requestId !== requestIdRef.current) return;

        setError(
          error instanceof Error
            ? error.message
            : "Unable to calculate cart price."
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(debounceTimer);
    };
  }, [cart, couponCode, retryCount]);

  return {
    pricePreview,
    loading,
    error,
    retry,
  };
};
