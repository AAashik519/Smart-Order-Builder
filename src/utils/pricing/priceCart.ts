import type { Menu, MenuOption } from "../../types/menu.types";
import type { MenuConfig } from "../validation/validation.types";

import {
  percentOfPoisha,
  roundPayableToWholeBdt,
} from "./money";

import type {
  PriceBreakdown,
  PriceCartInput,
  PriceCartResult,
  PricingCartItem,
  PricingRule,
  Promo,
} from "./pricing.types";

const getGroupQuantity = (
  config: MenuConfig,
  groupId: string,
): number =>
  Object.values(config[groupId] ?? {}).reduce(
    (total, quantity) => total + quantity,
    0,
  );

const getGroupOptions = (
  menu: Menu,
  config: MenuConfig,
  groupId: string,
): { option: MenuOption; quantity: number }[] => {
  const group = menu.groups.find((item) => item.id === groupId);

  if (!group) return [];

  return group.options.flatMap((option) => {
    const quantity = config[groupId]?.[option.id] ?? 0;

    return quantity > 0 ? [{ option, quantity }] : [];
  });
};

const dhakaClock = (serverTime: string, timezone: string): string => {
  const date = new Date(serverTime);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid server time.");
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const hour = parts.find((part) => part.type === "hour")?.value;
  const minute = parts.find((part) => part.type === "minute")?.value;
  const second = parts.find((part) => part.type === "second")?.value;

  if (!hour || !minute || !second) {
    throw new Error("Unable to calculate server time.");
  }

  return `${hour}:${minute}:${second}`;
};

const isBeforeCutoff = (
  serverTime: string,
  validBefore: string,
  timezone: string,
): boolean => {
  const threshold =
    validBefore.length === 5 ? `${validBefore}:00` : validBefore;

  return dhakaClock(serverTime, timezone) < threshold;
};

interface UnitPrice {
  base: number;
  optionsTotal: number;
  extraDiscount: number;
  conditionalDiscount: number;
  unitPrice: number;
}

const extraDiscountForUnit = (
  menu: Menu,
  config: MenuConfig,
  rule: Extract<PricingRule, { type: "buyExtraGetCheapestFree" }>,
): number => {
  const selectedExtras = getGroupOptions(menu, config, rule.groupId);
  const totalExtraQuantity = selectedExtras.reduce(
    (total, item) => total + item.quantity,
    0,
  );
  const freeQuantity =
    Math.floor(totalExtraQuantity / rule.buyQuantity) * rule.freeQuantity;

  if (freeQuantity <= 0) return 0;

  const unitPrices = selectedExtras.flatMap(({ option, quantity }) =>
    Array.from({ length: quantity }, () => option.price),
  );

  unitPrices.sort((left, right) => left - right);

  return unitPrices
    .slice(0, freeQuantity)
    .reduce((total, price) => total + price, 0);
};

const priceOneUnit = (
  menu: Menu,
  config: MenuConfig,
  pricingRules: PricingRule[],
): UnitPrice => {
  let optionsTotal = 0;

  menu.groups.forEach((group) => {
    getGroupOptions(menu, config, group.id).forEach(
      ({ option, quantity }) => {
        optionsTotal += option.price * quantity;
      },
    );
  });

  const step1 = menu.basePrice + optionsTotal;

  let extraDiscount = 0;

  pricingRules.forEach((rule) => {
    if (rule.type === "buyExtraGetCheapestFree") {
      extraDiscount += extraDiscountForUnit(menu, config, rule);
    }
  });

  const step2 = step1 - extraDiscount;
  let conditionalDiscount = 0;

  pricingRules.forEach((rule) => {
    if (rule.type !== "percentageDiscount") return;
    if (rule.applyTo !== "step2") return;

    const firstQuantity = getGroupQuantity(config, rule.condition.groupId);
    const secondQuantity = getGroupQuantity(
      config,
      rule.condition.secondGroupId,
    );

    if (
      firstQuantity < rule.condition.minimum ||
      secondQuantity < rule.condition.secondMinimum
    ) {
      return;
    }

    conditionalDiscount += percentOfPoisha(step2, rule.discountPercent);
  });

  return {
    base: menu.basePrice,
    optionsTotal,
    extraDiscount,
    conditionalDiscount,
    unitPrice: step2 - conditionalDiscount,
  };
};

interface PromoChoice {
  discount: number;
  code: string | null;
  couponApplied: boolean;
  couponRejectReason: string | null;
}

const chooseCartDiscount = (
  subtotal: number,
  promos: Promo[],
  serverTime: string,
  couponCode: string | null,
): PromoChoice => {
  const entered = couponCode?.trim() ?? "";
  const enteredCode = entered.length > 0 ? entered : null;

  const eligible: {
    code: string;
    discount: number;
    isFixed: boolean;
    isEnteredCoupon: boolean;
  }[] = [];

  let couponRejectReason: string | null = null;

  promos.forEach((promo) => {
    if (promo.type === "fixed") {
      if (subtotal < promo.minimumSubtotal) return;

      eligible.push({
        code: promo.code,
        discount: Math.min(promo.discountAmount, subtotal),
        isFixed: true,
        isEnteredCoupon: false,
      });

      return;
    }

    const matchesEntered =
      enteredCode !== null &&
      enteredCode.toLowerCase() === promo.code.toLowerCase();

    if (!matchesEntered) return;

    if (!isBeforeCutoff(serverTime, promo.validBefore, promo.timezone)) {
      couponRejectReason = `${promo.code} is only valid before ${promo.validBefore} (${promo.timezone}).`;
      return;
    }

    const percentageDiscount = percentOfPoisha(
      subtotal,
      promo.discountPercent,
    );

    eligible.push({
      code: promo.code,
      discount: Math.min(percentageDiscount, promo.maximumDiscount, subtotal),
      isFixed: false,
      isEnteredCoupon: true,
    });
  });

  if (enteredCode && !promos.some(
    (promo) => promo.code.toLowerCase() === enteredCode.toLowerCase(),
  )) {
    couponRejectReason = `${enteredCode} is not a coupon we recognise.`;
  }

  eligible.sort((left, right) => {
    if (right.discount !== left.discount) {
      return right.discount - left.discount;
    }

    if (left.isFixed !== right.isFixed) {
      return left.isFixed ? -1 : 1;
    }

    return left.code.localeCompare(right.code);
  });

  const winner = eligible[0];

  if (!winner) {
    return {
      discount: 0,
      code: null,
      couponApplied: false,
      couponRejectReason,
    };
  }

  const couponWon = winner.isEnteredCoupon;

  if (enteredCode && !couponWon && couponRejectReason === null) {
    couponRejectReason = `${enteredCode} was not applied because ${winner.code} is a larger discount.`;
  }

  return {
    discount: winner.discount,
    code: winner.code,
    couponApplied: couponWon,
    couponRejectReason: couponWon ? null : couponRejectReason,
  };
};

const emptyBreakdown = (): PriceBreakdown => ({
  basePrice: 0,
  optionsTotal: 0,
  extraDiscount: 0,
  conditionalDiscount: 0,
  itemSubtotal: 0,
  promoDiscount: 0,
  subtotal: 0,
  discountedSubtotal: 0,
  vat: 0,
  payable: 0,
  appliedPromo: null,
  couponCodeEntered: null,
  couponApplied: false,
  couponRejectReason: null,
});

export const priceCart = ({
  cart,
  menu,
  pricingRules,
  promos,
  serverTime,
  couponCode = null,
}: PriceCartInput): PriceCartResult => {
  if (cart.length === 0) {
    return { breakdown: emptyBreakdown() };
  }

  let basePrice = 0;
  let optionsTotal = 0;
  let extraDiscount = 0;
  let conditionalDiscount = 0;
  let subtotal = 0;

  cart.forEach((cartItem: PricingCartItem) => {
    const quantity = cartItem.quantity;

    if (!Number.isInteger(quantity) || quantity <= 0) return;

    const unit = priceOneUnit(menu, cartItem.config, pricingRules);

    basePrice += unit.base * quantity;
    optionsTotal += unit.optionsTotal * quantity;
    extraDiscount += unit.extraDiscount * quantity;
    conditionalDiscount += unit.conditionalDiscount * quantity;
    subtotal += unit.unitPrice * quantity;
  });

  const appliedPromo = chooseCartDiscount(
    subtotal,
    promos,
    serverTime,
    couponCode,
  );

  const discountedSubtotal = Math.max(0, subtotal - appliedPromo.discount);
  const vat = percentOfPoisha(discountedSubtotal, 5);
  const payable = roundPayableToWholeBdt(discountedSubtotal + vat);
  const entered = couponCode?.trim() ?? "";

  const breakdown: PriceBreakdown = {
    basePrice,
    optionsTotal,
    extraDiscount,
    conditionalDiscount,
    itemSubtotal: subtotal,
    promoDiscount: appliedPromo.discount,
    subtotal,
    discountedSubtotal,
    vat,
    payable,
    appliedPromo: appliedPromo.code,
    couponCodeEntered: entered.length > 0 ? entered : null,
    couponApplied: appliedPromo.couponApplied,
    couponRejectReason: appliedPromo.couponRejectReason,
  };

  return { breakdown };
};
