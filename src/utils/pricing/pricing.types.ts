
import type { Menu } from "../../types/menu.types";
import type { MenuConfig } from "../validation/validation.types";

export interface PricingCartItem {
  id: string;
  config: MenuConfig;
  quantity: number;
}

export interface PercentageDiscountRule {
  id: string;
  type: "percentageDiscount";
  condition: {
    groupId: string;
    minimum: number;
    secondGroupId: string;
    secondMinimum: number;
  };
  discountPercent: number;
  applyTo: "step2";
}

export interface BuyExtraGetCheapestFreeRule {
  id: string;
  type: "buyExtraGetCheapestFree";
  groupId: string;
  buyQuantity: number;
  freeQuantity: number;
  selection: "cheapest";
}

export type PricingRule =
  | PercentageDiscountRule
  | BuyExtraGetCheapestFreeRule;

export interface FixedPromo {
  id: string;
  code: string;
  type: "fixed";
  discountAmount: number;
  minimumSubtotal: number;
  description: string;
}

export interface PercentagePromo {
  id: string;
  code: string;
  type: "percentage";
  discountPercent: number;
  maximumDiscount: number;
  validBefore: string;
  timezone: string;
  description: string;
}

export type Promo = FixedPromo | PercentagePromo;

export interface PriceCartInput {
  cart: PricingCartItem[];
  menu: Menu;
  pricingRules: PricingRule[];
  promos: Promo[];
  serverTime: string;
  /** Typed coupon. C2 applies only when this matches and the server clock is inside the window. */
  couponCode?: string | null;
}

export interface PriceBreakdown {
  basePrice: number;
  optionsTotal: number;
  extraDiscount: number;
  conditionalDiscount: number;
  itemSubtotal: number;
  promoDiscount: number;
  subtotal: number;
  discountedSubtotal: number;
  vat: number;
  payable: number;
  appliedPromo: string | null;
  couponCodeEntered?: string | null;
  couponApplied?: boolean;
  couponRejectReason?: string | null;
}

export interface PriceCartResult {
  breakdown: PriceBreakdown;
}
