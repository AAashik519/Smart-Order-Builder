
import { http, HttpResponse } from "msw";

import fixtures from "../data/fixtures.json";

import { priceCart } from "../utils/pricing/priceCart";

import type {
  PricingCartItem,
  PricingRule,
  Promo,
} from "../utils/pricing/pricing.types";

import type { Menu } from "../types/menu.types";
import type { AddToCartRequest } from "../types/cart.types.ts";
import type { MenuConfig } from "../utils/validation/validation.types";
import type { PaymentMethod } from "../types/order.types";

import { getMockServerTime } from "./server-time";

import {
  createReservationInStore,
  getReservationStore,
  editReservationInStore,
  removeReservationFromStore,
  getCheckoutByIdempotencyKey,
  checkoutReservationsInStore,
  getOrderStore,
  allocateOrderId,
  getCartVersion,
  isStaleCartVersion,
} from "./reservation-store";

const CART_CONFLICT_MESSAGE =
  "Cart changed in another tab. Reload and try again.";

const readCartVersionHeader = (request: Request): number | undefined => {
  const raw = request.headers.get("x-cart-version");

  if (raw == null || raw === "") return undefined;

  const parsed = Number(raw);

  return Number.isInteger(parsed) ? parsed : undefined;
};

const cartConflictResponse = (serverTime: string) => {
  const state = getReservationStore(serverTime);

  return HttpResponse.json(
    {
      success: false,
      message: CART_CONFLICT_MESSAGE,
      data: {
        items: state.items,
        ingredients: state.ingredients,
      },
      version: getCartVersion(),
      serverTime,
    },
    { status: 409 },
  );
};

const isRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

const isPaymentMethod = (
  value: unknown
): value is PaymentMethod => {
  return (
    value === "card" ||
    value === "bkash" ||
    value === "cash"
  );
};

const getReservationId = (
  request: Request
): string | null => {
  const pathname = new URL(request.url).pathname;

  const id = pathname
    .split("/")
    .filter(Boolean)
    .pop();

  if (!id) {
    return null;
  }

  try {
    return decodeURIComponent(id);
  } catch {
    return null;
  }
};

const createInvalidRequestResponse = (
  message: string,
  status = 400
) => {
  return HttpResponse.json(
    {
      success: false,
      message,
    },
    { status }
  );
};

export const handlers = [
  // Health check
  http.get(/\/api\/health\/?$/, () => {
    return HttpResponse.json({
      success: true,
      message: "MSW is working!",
    });
  }),

  // Get menu
  http.get(/\/api\/menu\/?$/, () => {
    return HttpResponse.json({
      success: true,
      data: fixtures.menu,
    });
  }),

  // Get current available ingredients
  http.get(/\/api\/ingredients\/?$/, () => {
    const serverTime = getMockServerTime();

    const state = getReservationStore(serverTime);

    return HttpResponse.json({
      success: true,
      data: state.ingredients,
      serverTime,
    });
  }),

  // Get validation rules
  http.get(/\/api\/rules\/?$/, () => {
    return HttpResponse.json({
      success: true,
      data: fixtures.rules,
    });
  }),

  // Get promotions
  http.get(/\/api\/promos\/?$/, () => {
    return HttpResponse.json({
      success: true,
      data: fixtures.promos,
    });
  }),

  // Get pricing rules
  http.get(/\/api\/pricing-rules\/?$/, () => {
    return HttpResponse.json({
      success: true,
      data: fixtures.pricingRules,
    });
  }),

  // Get current reservations and available ingredients
  http.get(/\/api\/reservations\/?$/, () => {
    const serverTime = getMockServerTime();

    const state = getReservationStore(serverTime);

    return HttpResponse.json({
      success: true,
      data: {
        items: state.items,
        ingredients: state.ingredients,
      },
      version: getCartVersion(),
      serverTime,
    });
  }),

  // Get order history
  http.get(/\/api\/orders\/?$/, () => {
    const serverTime = getMockServerTime();
    const orders = getOrderStore();

    return HttpResponse.json({
      success: true,
      data: {
        orders,
        total: orders.length,
      },
      serverTime,
    });
  }),

  // Create reservation
  http.post(
    /\/api\/reservations\/?$/,
    async ({ request }) => {
      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return createInvalidRequestResponse(
          "Invalid JSON request body."
        );
      }

      if (!isRecord(body)) {
        return createInvalidRequestResponse(
          "Invalid reservation request."
        );
      }

      const { idempotencyKey, config, quantity } = body;

      if (
        typeof idempotencyKey !== "string" ||
        !idempotencyKey.trim() ||
        !isRecord(config) ||
        !Number.isInteger(quantity) ||
        Number(quantity) <= 0
      ) {
        return createInvalidRequestResponse(
          "Invalid reservation request."
        );
      }

      const reservationRequest: AddToCartRequest = {
        idempotencyKey,
        config: config as MenuConfig,
        quantity: Number(quantity),
      };

      const serverTime = getMockServerTime();

      if (isStaleCartVersion(readCartVersionHeader(request))) {
        return cartConflictResponse(serverTime);
      }

      if (request.headers.get("x-mock-fail") === "before-commit") {
        return HttpResponse.json(
          {
            success: false,
            message:
              "Reserve failed before any stock was held. Your configuration is unchanged.",
            data: {
              item: null,
              items: getReservationStore(serverTime).items,
              ingredients: getReservationStore(serverTime).ingredients,
            },
            serverTime,
          },
          { status: 500 },
        );
      }

      const result = createReservationInStore(
        reservationRequest,
        serverTime
      );

      const status = result.success
        ? result.replayed
          ? 200
          : 201
        : result.message?.startsWith("Short:")
          ? 409
          : 400;

      return HttpResponse.json(
        {
          success: result.success,
          data: {
            item: result.item ?? null,
            items: result.state.items,
            ingredients: result.state.ingredients,
          },
          message: result.message,
          version: getCartVersion(),
          serverTime,
        },
        { status }
      );
    }
  ),

  // Edit existing reservation
  http.patch(
    /\/api\/reservations\/[^/]+\/?$/,
    async ({ request }) => {
      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return createInvalidRequestResponse(
          "Invalid JSON request body."
        );
      }

      if (!isRecord(body)) {
        return createInvalidRequestResponse(
          "Invalid reservation request."
        );
      }

      const { config, quantity } = body;

      if (
        !isRecord(config) ||
        !Number.isInteger(quantity) ||
        Number(quantity) <= 0
      ) {
        return createInvalidRequestResponse(
          "Invalid reservation request."
        );
      }

      const itemId = getReservationId(request);

      if (!itemId) {
        return createInvalidRequestResponse(
          "Invalid reservation ID."
        );
      }

      const serverTime = getMockServerTime();

      if (isStaleCartVersion(readCartVersionHeader(request))) {
        return cartConflictResponse(serverTime);
      }

      const result = editReservationInStore(
        {
          itemId,
          config: config as MenuConfig,
          quantity: Number(quantity),
        },
        serverTime
      );

      const status = result.success
        ? 200
        : result.message === "Cart item not found."
          ? 404
          : result.message === "Expired reservation cannot be edited." ||
              result.message?.startsWith("Short:")
            ? 409
            : 400;

      return HttpResponse.json(
        {
          success: result.success,
          data: {
            item: result.item ?? null,
            items: result.state.items,
            ingredients: result.state.ingredients,
          },
          message: result.message,
          version: getCartVersion(),
          serverTime,
        },
        { status }
      );
    }
  ),

  // Remove reservation
  http.delete(
    /\/api\/reservations\/[^/]+\/?$/,
    ({ request }) => {
      const itemId = getReservationId(request);

      if (!itemId) {
        return createInvalidRequestResponse(
          "Invalid reservation ID."
        );
      }

      const serverTime = getMockServerTime();

      if (isStaleCartVersion(readCartVersionHeader(request))) {
        return cartConflictResponse(serverTime);
      }

      const result = removeReservationFromStore(
        itemId,
        serverTime
      );

      return HttpResponse.json(
        {
          success: result.success,
          data: {
            items: result.state.items,
            ingredients: result.state.ingredients,
          },
          message: result.message,
          version: getCartVersion(),
          serverTime,
        },
        {
          status: result.success ? 200 : 404,
        }
      );
    }
  ),

  // Checkout
  http.post(
    /\/api\/checkout\/?$/,
    async ({ request }) => {
      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return createInvalidRequestResponse(
          "Invalid JSON request body."
        );
      }

      if (!isRecord(body)) {
        return createInvalidRequestResponse(
          "Invalid checkout request."
        );
      }

      const { idempotencyKey, paymentMethod, couponCode } = body;

      if (
        typeof idempotencyKey !== "string" ||
        !idempotencyKey.trim() ||
        !isPaymentMethod(paymentMethod) ||
        (couponCode !== undefined &&
          couponCode !== null &&
          typeof couponCode !== "string")
      ) {
        return createInvalidRequestResponse(
          "Invalid checkout request."
        );
      }

      const serverTime = getMockServerTime();

      const existingOrder = getCheckoutByIdempotencyKey(
        idempotencyKey
      );

      if (existingOrder) {
        const currentState =
          getReservationStore(serverTime);

        return HttpResponse.json(
          {
            success: true,
            data: {
              order: existingOrder,
              items: currentState.items,
              ingredients: currentState.ingredients,
            },
            message: "Checkout already completed.",
            version: getCartVersion(),
            serverTime,
          },
          { status: 200 }
        );
      }

      if (isStaleCartVersion(readCartVersionHeader(request))) {
        return cartConflictResponse(serverTime);
      }

      const state = getReservationStore(serverTime);

      const activeItems = state.items.filter(
        (item) => item.status === "active"
      );

      if (activeItems.length === 0) {
        return HttpResponse.json(
          {
            success: false,
            data: {
              order: null,
              items: state.items,
              ingredients: state.ingredients,
            },
            message:
              "No active reservations available for checkout.",
            serverTime,
          },
          { status: 409 }
        );
      }

      // Recalculate the authoritative price on the server.
      const pricingCart: PricingCartItem[] =
        activeItems.map((item) => ({
          id: item.id,
          config: item.config,
          quantity: item.quantity,
        }));

      const priceResult = priceCart({
        cart: pricingCart,
        menu: fixtures.menu as unknown as Menu,
        pricingRules:
          fixtures.pricingRules as unknown as PricingRule[],
        promos: fixtures.promos as unknown as Promo[],
        serverTime,
        couponCode: typeof couponCode === "string" ? couponCode : null,
      });

      const result = checkoutReservationsInStore(
        {
          idempotencyKey,
          orderId: allocateOrderId(),
          paymentMethod,
          breakdown: priceResult.breakdown,
        },
        serverTime
      );

      if (result.success === false) {
        return HttpResponse.json(
          {
            success: false,
            data: {
              order: null,
              items: result.state.items,
              ingredients: result.state.ingredients,
            },
            message: result.message,
            serverTime,
          },
          { status: 409 }
        );
      }

      return HttpResponse.json(
        {
          success: true,
          data: {
            order: result.order,
            items: result.state.items,
            ingredients: result.state.ingredients,
          },
          message: "Order created successfully.",
          serverTime,
        },
        {
          status: result.replayed ? 200 : 201,
        }
      );
    }
  ),

  // Calculate cart price
  http.post(
    /\/api\/price\/?$/,
    async ({ request }) => {
      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return createInvalidRequestResponse(
          "Invalid JSON request body."
        );
      }

      if (
        !isRecord(body) ||
        !Array.isArray(body.cart)
      ) {
        return createInvalidRequestResponse(
          "Invalid cart data."
        );
      }

      const couponCode =
        typeof body.couponCode === "string" ? body.couponCode : null;

      const latency =
        Math.floor(Math.random() * 1301) + 200;

      await new Promise((resolve) =>
        setTimeout(resolve, latency)
      );

      if (Math.random() < 0.15) {
        return HttpResponse.json(
          {
            success: false,
            message:
              "Price preview is temporarily unavailable.",
          },
          { status: 503 }
        );
      }

      const serverTime = getMockServerTime();

      const result = priceCart({
        cart: body.cart as PricingCartItem[],
        menu: fixtures.menu as unknown as Menu,
        pricingRules:
          fixtures.pricingRules as unknown as PricingRule[],
        promos: fixtures.promos as unknown as Promo[],
        serverTime,
        couponCode,
      });

      return HttpResponse.json({
        success: true,
        data: result,
        serverTime,
      });
    }
  ),
];
