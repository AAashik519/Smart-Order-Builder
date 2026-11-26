import { describe, expect, it } from "vitest";

import fixtures from "../data/fixtures.json";
import { seedOrders } from "../data/orders.seed";

import type { Ingredient, Menu } from "../types/menu.types";
import type { MenuConfig } from "../utils/validation/validation.types";
import type { PricingRule, Promo } from "../utils/pricing/pricing.types";
import type { ValidationRule } from "../utils/validation/validation.types";

import { validate } from "../utils/validation/validate";
import { priceCart } from "../utils/pricing/priceCart";
import { getIngredientRequirements } from "../utils/stock/stock";
import {
  getBestSellingOption,
  getCouponRedemptionCount,
  getPaymentMethodStats,
  getTotalRevenue,
} from "../utils/analytics/order-analytics";

const menu = fixtures.menu as unknown as Menu;
const pricingRules = fixtures.pricingRules as unknown as PricingRule[];
const promos = fixtures.promos as unknown as Promo[];

const configC: MenuConfig = {
  bread: { paratha: 1 },
  eggs: { fried: 2 },
  protein: { tofu: 1 },
  extras: { cheese: 2, beans: 1, mushroom: 1 },
  sauce: { chili: 1 },
};

const configA: MenuConfig = {
  bread: { toast: 1 },
  eggs: { scrambled: 2 },
  protein: { sausage: 1 },
  sauce: { ketchup: 1 },
};

const allowedB: MenuConfig = {
  bread: { croissant: 1 },
  eggs: { omelette: 1, fried: 3 },
  protein: { sausage: 1, bacon: 1 },
  extras: { hashbrown: 1, mushroom: 1 },
  sauce: { hollandaise: 1 },
};

const stillC: MenuConfig = configC;

const priceLines = (
  lines: { config: MenuConfig; quantity: number }[],
  serverTime: string,
  couponCode: string | null,
) =>
  priceCart({
    cart: lines.map((line, index) => ({
      id: `q-${index}`,
      config: line.config,
      quantity: line.quantity,
    })),
    menu,
    pricingRules,
    promos,
    serverTime,
    couponCode,
  }).breakdown;

const maxUnitsOfC = (): { units: number; limiter: string } => {
  const recipe = getIngredientRequirements(configC, menu.groups, 1);
  let units = Number.POSITIVE_INFINITY;
  let limiter = "none";

  recipe.forEach((need) => {
    const ingredient = (fixtures.ingredients as Ingredient[]).find(
      (item) => item.id === need.ingredientId,
    );
    const possible = Math.floor((ingredient?.stock ?? 0) / need.quantity);

    if (possible < units) {
      units = possible;
      limiter = ingredient?.name.toLowerCase() ?? need.ingredientId;
    }
  });

  return { units, limiter };
};

const cheapestValid = (): { label: string; price: number } => {
  let best = { label: "", price: Number.POSITIVE_INFINITY, units: Number.POSITIVE_INFINITY };

  const breads = menu.groups.find((group) => group.id === "bread")!.options;
  const sauces = menu.groups.find((group) => group.id === "sauce")!.options;

  const eggPlans: Record<string, number>[] = [];

  for (let fried = 0; fried <= 6; fried += 1) {
    for (let scrambled = 0; scrambled <= 6; scrambled += 1) {
      for (let omelette = 0; omelette <= 6; omelette += 1) {
        const total = fried + scrambled + omelette;

        if (total < 2 || total > 6 || total % 2 !== 0) continue;

        eggPlans.push({
          ...(fried ? { fried } : {}),
          ...(scrambled ? { scrambled } : {}),
          ...(omelette ? { omelette } : {}),
        });
      }
    }
  }

  const proteinPlans: Record<string, number>[] = [];

  for (let sausage = 0; sausage <= 3; sausage += 1) {
    for (let bacon = 0; bacon <= 3; bacon += 1) {
      for (let tofu = 0; tofu <= 3; tofu += 1) {
        const total = sausage + bacon + tofu;

        if (total < 1 || total > 3) continue;

        proteinPlans.push({
          ...(sausage ? { sausage } : {}),
          ...(bacon ? { bacon } : {}),
          ...(tofu ? { tofu } : {}),
        });
      }
    }
  }

  const saucePlans: Record<string, number>[] = [{}];

  sauces.forEach((sauce) => {
    saucePlans.push({ [sauce.id]: 1 });
  });

  for (let left = 0; left < sauces.length; left += 1) {
    for (let right = left + 1; right < sauces.length; right += 1) {
      saucePlans.push({
        [sauces[left].id]: 1,
        [sauces[right].id]: 1,
      });
    }
  }

  breads.forEach((bread) => {
    eggPlans.forEach((eggs) => {
      proteinPlans.forEach((protein) => {
        saucePlans.forEach((sauce) => {
          const config: MenuConfig = {
            bread: { [bread.id]: 1 },
            eggs,
            protein,
            ...(Object.keys(sauce).length > 0 ? { sauce } : {}),
          };

          const violations = validate(
            config,
            menu.groups,
            fixtures.rules as ValidationRule[],
          );

          if (violations.length > 0) return;

          const priced = priceLines(
            [{ config, quantity: 1 }],
            "2026-11-25T12:00:00+06:00",
            null,
          );
          const units = Object.values(config).reduce(
            (total, group) =>
              total + Object.values(group).reduce((sum, qty) => sum + qty, 0),
            0,
          );
          const label = JSON.stringify(config);

          if (
            priced.subtotal < best.price ||
            (priced.subtotal === best.price && units < best.units)
          ) {
            best = { label, price: priced.subtotal, units };
          }
        });
      });
    });
  });

  return { label: best.label, price: best.price };
};

describe("ANSWERS.md figures", () => {
  it("prints Q1 to Q8", () => {
    const q1 = maxUnitsOfC();
    const q2 = cheapestValid();
    const morning = priceLines(
      [{ config: configA, quantity: 3 }],
      "2026-11-25T10:30:00+06:00",
      "MORNING15",
    );
    const afternoon = priceLines(
      [{ config: configA, quantity: 3 }],
      "2026-11-25T11:30:00+06:00",
      "MORNING15",
    );
    const afterTc10 = priceLines(
      [
        { config: allowedB, quantity: 1 },
        { config: stillC, quantity: 2 },
      ],
      "2026-11-25T11:30:00+06:00",
      "MORNING15",
    );
    const payments = getPaymentMethodStats(seedOrders);
    const bestPay = (Object.entries(payments) as [string, { revenue: number }][])
      .sort((left, right) => right[1].revenue - left[1].revenue)[0];

    const report = {
      q1,
      q2,
      q3: { morning, afternoon },
      q4: afterTc10,
      q5: seedOrders.map((order) => ({
        id: order.id,
        payable: order.total,
        couponApplied: order.couponApplied,
        couponCode: order.couponCode,
        createdAt: order.createdAt,
      })),
      revenue: getTotalRevenue(seedOrders),
      q6: getBestSellingOption(seedOrders),
      q7: bestPay,
      q8: getCouponRedemptionCount(seedOrders),
    };

    console.log(JSON.stringify(report, null, 2));

    expect(q1).toEqual({ units: 2, limiter: "cheese" });
    expect(q2.price).toBe(36000);
    expect(morning.subtotal).toBe(114000);
    expect(morning.promoDiscount).toBe(15000);
    expect(morning.vat).toBe(4950);
    expect(morning.payable).toBe(104000);
    expect(afternoon.promoDiscount).toBe(0);
    expect(afternoon.vat).toBe(5700);
    expect(afternoon.payable).toBe(119700);
    expect(afterTc10.payable).toBe(160000);
    expect(getTotalRevenue(seedOrders)).toBe(499500);
    expect(getBestSellingOption(seedOrders)?.optionId).toBe("fried");
    expect(bestPay?.[0]).toBe("card");
    expect(getCouponRedemptionCount(seedOrders)).toBe(3);
  });
});
