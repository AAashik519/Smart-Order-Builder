import fixtures from "./fixtures.json";
import seedFile from "./orders.seed.json";

import type { Menu } from "../types/menu.types";
import type { CartItem } from "../types/cart.types";
import type { Order, PaymentMethod } from "../types/order.types";
import type { MenuConfig } from "../utils/validation/validation.types";
import type { PricingRule, Promo } from "../utils/pricing/pricing.types";

import { priceCart } from "../utils/pricing/priceCart";

interface SeedLine {
  qty: number;
  options: Record<string, number>;
}

interface SeedOrder {
  id: string;
  createdAt: string;
  paymentMethod: PaymentMethod;
  couponCode: string | null;
  lines: SeedLine[];
}

const menu = fixtures.menu as unknown as Menu;
const pricingRules = fixtures.pricingRules as unknown as PricingRule[];
const promos = fixtures.promos as unknown as Promo[];

export const optionsToConfig = (
  sourceMenu: Menu,
  options: Record<string, number>,
): MenuConfig => {
  const config: MenuConfig = {};

  Object.entries(options).forEach(([optionId, quantity]) => {
    const group = sourceMenu.groups.find((item) =>
      item.options.some((option) => option.id === optionId),
    );

    if (!group) {
      throw new Error(`Unknown option id in seed order: ${optionId}`);
    }

    config[group.id] = {
      ...config[group.id],
      [optionId]: quantity,
    };
  });

  return config;
};

const toCartItem = (
  orderId: string,
  line: SeedLine,
  index: number,
  createdAt: string,
): CartItem => ({
  id: `${orderId}-line-${index + 1}`,
  reservationId: `${orderId}-line-${index + 1}`,
  config: optionsToConfig(menu, line.options),
  quantity: line.qty,
  allocation: [],
  status: "expired",
  expiresAt: createdAt,
});

export const priceSeedOrders = (): Order[] => {
  const orders = (seedFile as { orders: SeedOrder[] }).orders;

  return orders.map((seed) => {
    const items = seed.lines.map((line, index) =>
      toCartItem(seed.id, line, index, seed.createdAt),
    );

    const priced = priceCart({
      cart: items.map((item) => ({
        id: item.id,
        config: item.config,
        quantity: item.quantity,
      })),
      menu,
      pricingRules,
      promos,
      serverTime: seed.createdAt,
      couponCode: seed.couponCode,
    });

    return {
      id: seed.id,
      items,
      paymentMethod: seed.paymentMethod,
      status: "paid",
      breakdown: priced.breakdown,
      total: priced.breakdown.payable,
      createdAt: seed.createdAt,
      couponCode: priced.breakdown.couponCodeEntered ?? null,
      couponApplied: priced.breakdown.couponApplied ?? false,
      couponRejectReason: priced.breakdown.couponRejectReason ?? null,
    };
  });
};

export const seedOrders: Order[] = priceSeedOrders();
