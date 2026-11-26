
import { describe, expect, it } from "vitest";
import fixtures from "../../data/fixtures.json";

import type { Menu } from "../../types/menu.types";
import type { MenuConfig } from "../validation/validation.types";

import { priceCart } from "./priceCart";
import type {
  PriceCartInput,
  PricingRule,
  Promo,
} from "./pricing.types";

const menu = fixtures.menu as unknown as Menu;

const pricingRules =
  fixtures.pricingRules as unknown as PricingRule[];

const promos = fixtures.promos as unknown as Promo[];

const createInput = (
  config: MenuConfig,
  serverTime = "2026-11-25T12:00:00+06:00",
  quantity = 1,
  couponCode: string | null = null,
): PriceCartInput => ({
  cart: [
    {
      id: "test-item",
      config,
      quantity,
    },
  ],
  menu,
  pricingRules,
  promos,
  serverTime,
  couponCode,
});

describe("priceCart", () => {
  it("should calculate base price and selected option prices", () => {
    const config: MenuConfig = {
      bread: { toast: 1 },
      eggs: { fried: 2 },
      protein: { "sausage": 1 },
    };

    const result = priceCart(createInput(config));

    expect(result.breakdown.basePrice).toBe(25000);
    expect(result.breakdown.optionsTotal).toBe(12000);
    expect(result.breakdown.subtotal).toBe(37000);
    expect(result.breakdown.vat).toBe(1850);
    expect(result.breakdown.payable).toBe(38900);
  });

  it("should apply P2 discount to the cheapest extra", () => {
    const config: MenuConfig = {
      bread: { toast: 1 },
      eggs: { fried: 2 },
      protein: { "sausage": 1 },
      extras: {
        hashbrown: 1,
        mushroom: 1,
        beans: 1,
      },
    };

    const result = priceCart(createInput(config));

    expect(result.breakdown.extraDiscount).toBe(2500);
    expect(result.breakdown.subtotal).toBe(44000);
    expect(result.breakdown.payable).toBe(46200);
  });

  it("should apply P1 when egg and protein conditions are met", () => {
    const config: MenuConfig = {
      bread: { toast: 1 },
      eggs: { fried: 4 },
      protein: { "sausage": 2 },
    };

    const result = priceCart(createInput(config));

    expect(result.breakdown.conditionalDiscount).toBe(4900);
    expect(result.breakdown.subtotal).toBe(44100);
    expect(result.breakdown.payable).toBe(46300);
  });

  it("should not apply P1 when egg quantity is below minimum", () => {
    const config: MenuConfig = {
      bread: { toast: 1 },
      eggs: { fried: 2 },
      protein: { "sausage": 2 },
    };

    const result = priceCart(createInput(config));

    expect(result.breakdown.conditionalDiscount).toBe(0);
  });

  it("should apply C1 fixed discount when subtotal reaches minimum", () => {
    const config: MenuConfig = {
      bread: { croissant: 1 },
      eggs: { omelette: 6 },
      protein: { "bacon": 3 },
      extras: { cheese: 4 },
    };

    const result = priceCart(
      createInput(config, "2026-11-25T12:00:00+06:00", 2)
    );

    expect(result.breakdown.promoDiscount).toBe(10000);
    expect(result.breakdown.appliedPromo).toBe("FIXED100");
  });

  it("should apply C2 before 11 AM and respect maximum discount", () => {
    const config: MenuConfig = {
      bread: { toast: 1 },
      eggs: { fried: 2 },
      protein: { "sausage": 1 },
    };

    const result = priceCart(
      createInput(config, "2026-11-25T10:59:00+06:00", 1, "MORNING15")
    );

    expect(result.breakdown.promoDiscount).toBe(5550);
    expect(result.breakdown.appliedPromo).toBe("MORNING15");
  });

  it("should reject C2 at exactly 11 AM", () => {
    const config: MenuConfig = {
      bread: { toast: 1 },
      eggs: { fried: 2 },
      protein: { "sausage": 1 },
    };

    const result = priceCart(
      createInput(config, "2026-11-25T11:00:00+06:00")
    );

    expect(result.breakdown.promoDiscount).toBe(0);
    expect(result.breakdown.appliedPromo).toBeNull();
  });

  it("should calculate VAT at 5 percent", () => {
    const config: MenuConfig = {
      bread: { toast: 1 },
      eggs: { fried: 2 },
      protein: { "sausage": 1 },
    };

    const result = priceCart(createInput(config));

    expect(result.breakdown.vat).toBe(1850);
  });

  it("should return zero payable for an empty cart", () => {
    const result = priceCart({
      cart: [],
      menu,
      pricingRules,
      promos,
      serverTime: "2026-11-25T12:00:00+06:00",
    });

    expect(result.breakdown.payable).toBe(0);
  });

  it("should accept MORNING15 at 10:59:59 AM", () => {
    const config: MenuConfig = {
      bread: { toast: 1 },
      eggs: { fried: 2 },
      protein: { "sausage": 1 },
    };

    const result = priceCart(
      createInput(config, "2026-11-25T10:59:59+06:00", 1, "MORNING15")
    );

    expect(result.breakdown.appliedPromo).toBe("MORNING15");
    expect(result.breakdown.promoDiscount).toBe(5550);
  });

  it("should apply the best eligible promo at exactly 11 AM", () => {
    const config: MenuConfig = {
      bread: { croissant: 1 },
      eggs: { omelette: 6 },
      protein: { "bacon": 3 },
      extras: { cheese: 4 },
    };

    const result = priceCart(
      createInput(config, "2026-11-25T11:00:00+06:00", 2)
    );

    expect(result.breakdown.appliedPromo).toBe("FIXED100");
    expect(result.breakdown.promoDiscount).toBe(10000);
  });
});
