
import type { CartItem } from "../types/cart.types.ts";
import type { Order, PaymentMethod } from "../types/order.types.ts";

export interface CheckoutRequest {
  idempotencyKey: string;
  paymentMethod: PaymentMethod;
  couponCode?: string | null;
  cartVersion?: number | null;
}

export interface CheckoutResponse {
  success: true;
  data: {
    order: Order;
    items: CartItem[];
    ingredients: unknown[];
  };
  message: string;
  serverTime: string;
}

const getErrorMessage = async (
  response: Response,
): Promise<string> => {
  try {
    const body: unknown = await response.json();

    if (
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
    ) {
      return body.message;
    }
  } catch {
    // Use fallback message.
  }

  return "Checkout failed. Please try again.";
};

export const checkoutOrder = async (
  payload: CheckoutRequest,
): Promise<CheckoutResponse> => {
  const { cartVersion, ...checkoutBody } = payload;

  const response = await fetch("/api/checkout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(typeof cartVersion === "number"
        ? { "x-cart-version": String(cartVersion) }
        : {}),
    },
    body: JSON.stringify(checkoutBody),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const result = (await response.json()) as CheckoutResponse;

  if (!result.success || !result.data.order) {
    throw new Error(result.message || "Checkout failed.");
  }

  return result;
};
