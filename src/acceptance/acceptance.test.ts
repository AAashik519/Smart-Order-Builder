import { describe, expect, it } from "vitest";

import fixtures from "../data/fixtures.json";
import { seedOrders } from "../data/orders.seed";

import type { Ingredient, Menu } from "../types/menu.types";
import type { MenuConfig } from "../utils/validation/validation.types";
import type { PricingRule, Promo } from "../utils/pricing/pricing.types";
import type { ValidationRule } from "../utils/validation/validation.types";

import { validate } from "../utils/validation/validate";
import { priceCart } from "../utils/pricing/priceCart";
import {
  checkIngredientStock,
  formatShortages,
  getIngredientRequirements,
} from "../utils/stock/stock";
import {
  getBestSellingOption,
  getCouponRedemptionCount,
  getPaymentMethodStats,
  getTotalRevenue,
} from "../utils/analytics/order-analytics";

const menu = fixtures.menu as unknown as Menu;
const rules = fixtures.rules as ValidationRule[];
const promos = fixtures.promos as unknown as Promo[];
const pricingRules = fixtures.pricingRules as unknown as PricingRule[];
const groups = menu.groups;

const configA: MenuConfig = {
  bread: { toast: 1 },
  eggs: { scrambled: 2 },
  protein: { sausage: 1 },
  sauce: { ketchup: 1 },
};

const configB: MenuConfig = {
  bread: { croissant: 1 },
  eggs: { omelette: 2, fried: 2 },
  protein: { sausage: 1, bacon: 1 },
  extras: { hashbrown: 1, mushroom: 1 },
  sauce: { hollandaise: 1 },
};

const configC: MenuConfig = {
  bread: { paratha: 1 },
  eggs: { fried: 2 },
  protein: { tofu: 1 },
  extras: { cheese: 2, beans: 1, mushroom: 1 },
  sauce: { chili: 1 },
};

const priceOf = (
  items: { config: MenuConfig; quantity: number }[],
  serverTime: string,
  couponCode: string | null = null,
) =>
  priceCart({
    cart: items.map((item, index) => ({
      id: `line-${index}`,
      config: item.config,
      quantity: item.quantity,
    })),
    menu,
    pricingRules,
    promos,
    serverTime,
    couponCode,
  }).breakdown;

describe("section 9 acceptance", () => {
  it("TC-01 blocks scrambled x3 on the egg step", () => {
    const violations = validate(
      {
        bread: { toast: 1 },
        eggs: { scrambled: 3 },
        protein: { sausage: 1 },
      },
      groups,
      rules,
    );

    expect(
      violations.some((item) => item.ruleId === "STEP_eggs"),
    ).toBe(true);
    expect(violations.map((item) => item.message).join(" ")).toMatch(
      /eggs total must be 2-6 in steps of 2/,
    );
  });

  it("TC-02 croissant override wins over the extras max", () => {
    const violations = validate(
      {
        bread: { croissant: 1 },
        eggs: { fried: 2 },
        protein: { tofu: 1 },
        extras: { cheese: 1, mushroom: 1, beans: 1 },
      },
      groups,
      rules,
    );

    expect(violations.some((item) => item.ruleId === "R3")).toBe(true);
    expect(violations.map((item) => item.message).join(" ")).toMatch(
      /Extras maximum is 2 because Croissant is selected/,
    );
  });

  it("TC-03 hollandaise requires scrambled or omelette", () => {
    const violations = validate(
      {
        bread: { toast: 1 },
        eggs: { fried: 2 },
        protein: { sausage: 1 },
        sauce: { hollandaise: 1 },
      },
      groups,
      rules,
    );

    expect(violations.map((item) => item.message).join(" ")).toMatch(
      /Hollandaise requires/,
    );
  });

  it("TC-04 lists both exclude violations", () => {
    const violations = validate(
      {
        bread: { toast: 1 },
        eggs: { scrambled: 2 },
        protein: { tofu: 1, bacon: 1 },
        sauce: { chili: 1, hollandaise: 1 },
      },
      groups,
      rules,
    );

    const ids = violations.map((item) => item.ruleId);

    expect(ids).toContain("R2");
    expect(ids).toContain("R4");
  });

  it("TC-05 unit prices of A, B and C", () => {
    expect(priceOf([{ config: configA, quantity: 1 }], "2026-11-25T12:00:00+06:00").subtotal).toBe(38000);
    expect(priceOf([{ config: configB, quantity: 1 }], "2026-11-25T12:00:00+06:00").subtotal).toBe(67950);
    expect(priceOf([{ config: configC, quantity: 1 }], "2026-11-25T12:00:00+06:00").subtotal).toBe(49000);
  });

  it("TC-06 morning coupon wins and VAT rounds half-up", () => {
    const priced = priceOf(
      [
        { config: configB, quantity: 1 },
        { config: configC, quantity: 2 },
      ],
      "2026-11-25T10:59:59+06:00",
      "MORNING15",
    );

    expect(priced.subtotal).toBe(165950);
    expect(priced.promoDiscount).toBe(15000);
    expect(priced.appliedPromo).toBe("MORNING15");
    expect(priced.vat).toBe(7548);
    expect(priced.payable).toBe(158500);
  });

  it("TC-07 rejects the coupon at 11:00 and applies C1", () => {
    const priced = priceOf(
      [
        { config: configB, quantity: 1 },
        { config: configC, quantity: 2 },
      ],
      "2026-11-25T11:00:00+06:00",
      "MORNING15",
    );

    expect(priced.couponApplied).toBe(false);
    expect(priced.appliedPromo).toBe("FIXED100");
    expect(priced.promoDiscount).toBe(10000);
    expect(priced.vat).toBe(7798);
    expect(priced.payable).toBe(163700);
  });

  it("TC-08 to TC-11 shared stock and net edit", () => {
    const stock = structuredClone(fixtures.ingredients) as Ingredient[];

    const consume = (config: MenuConfig, quantity: number) => {
      getIngredientRequirements(config, groups, quantity).forEach((need) => {
        const ingredient = stock.find((item) => item.id === need.ingredientId);

        if (!ingredient) return;

        ingredient.stock -= need.quantity;
      });
    };

    consume(configB, 1);
    consume(configC, 2);

    expect(stock.find((item) => item.id === "egg")?.stock).toBe(0);
    expect(stock.find((item) => item.id === "cheese")?.stock).toBe(0);
    expect(stock.find((item) => item.id === "croissant")?.stock).toBe(1);

    const blocked = checkIngredientStock(
      getIngredientRequirements(
        {
          bread: { toast: 1 },
          eggs: { fried: 2 },
          protein: { sausage: 1 },
        },
        groups,
        1,
      ),
      stock,
    );

    expect(blocked.isAvailable).toBe(false);
    expect(formatShortages(blocked.shortages)).toMatch(/egg/);

    const ownB = getIngredientRequirements(configB, groups, 1);
    const editedB: MenuConfig = {
      ...configB,
      eggs: { omelette: 3, fried: 1 },
    };

    const shortEdit = checkIngredientStock(
      getIngredientRequirements(editedB, groups, 1),
      stock,
      ownB,
    );

    expect(formatShortages(shortEdit.shortages)).toBe("Short: 1 egg");

    const allowedB: MenuConfig = {
      ...configB,
      eggs: { omelette: 1, fried: 3 },
    };

    const allowed = checkIngredientStock(
      getIngredientRequirements(allowedB, groups, 1),
      stock,
      ownB,
    );

    expect(allowed.isAvailable).toBe(true);
    expect(priceOf([{ config: allowedB, quantity: 1 }], "2026-11-25T12:00:00+06:00").subtotal).toBe(64350);

    const ownC = getIngredientRequirements(configC, groups, 2);
    const raisedC = checkIngredientStock(
      getIngredientRequirements(configC, groups, 3),
      stock,
      ownC,
    );

    expect(formatShortages(raisedC.shortages)).toBe("Short: 2 egg, 2 cheese");
  });

  it("prices every seed order and keeps coupon facts", () => {
    expect(seedOrders).toHaveLength(6);
    expect(seedOrders.map((order) => order.total)).toEqual([
      33900, 71300, 127100, 57800, 86600, 122800,
    ]);
    expect(getTotalRevenue(seedOrders)).toBe(499500);
    expect(getBestSellingOption(seedOrders)).toEqual({
      optionId: "fried",
      quantity: 10,
    });
    expect(getCouponRedemptionCount(seedOrders)).toBe(3);
    expect(seedOrders.find((order) => order.id === "ORD-1006")?.couponApplied).toBe(false);

    const payments = getPaymentMethodStats(seedOrders);
    expect(payments.card.revenue).toBeGreaterThan(payments.bkash.revenue);
    expect(payments.card.revenue).toBeGreaterThan(payments.cash.revenue);
  });
});
