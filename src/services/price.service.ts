
import type {
  PriceCartResult,
  PricingCartItem,
} from "../utils/pricing/pricing.types";

interface PriceApiResponse {
  success: boolean;
  data: PriceCartResult;
  serverTime: string;
}

export interface PricePreview {
  breakdown: PriceCartResult["breakdown"];
  serverTime: string;
}

export const priceService = {
  getPrice: async (
    cart: PricingCartItem[],
    couponCode: string | null = null,
  ): Promise<PricePreview> => {
    const response = await fetch("/api/price", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ cart, couponCode }),
    });

    if (!response.ok) {
      throw new Error(
        response.status === 503
          ? "Price preview is temporarily unavailable. Please retry."
          : "Unable to calculate cart price."
      );
    }

    const result: PriceApiResponse = await response.json();

    if (!result.success) {
      throw new Error("Unable to calculate cart price.");
    }

    return {
      breakdown: result.data.breakdown,
      serverTime: result.serverTime,
    };
  },
};
