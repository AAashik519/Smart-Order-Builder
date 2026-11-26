import type { Order } from "../../types/order.types";
import type { MenuConfig } from "../validation/validation.types";

export interface PublicOrderLine {
  qty: number;
  options: Record<string, number>;
}

export interface PublicOrder {
  id: string;
  createdAt: string;
  paymentMethod: Order["paymentMethod"];
  coupon: {
    codeEntered: string | null;
    applied: boolean;
    rejectReason: string | null;
  };
  lines: PublicOrderLine[];
  totals: {
    subtotal: number;
    extraDiscount: number;
    comboDiscount: number;
    cartDiscount: number;
    appliedDiscount: string | null;
    discountedSubtotal: number;
    vat: number;
    payable: number;
  };
}

export interface PublicOrderFile {
  schemaVersion: 1;
  currency: "BDT";
  moneyUnit: "poisha";
  orders: PublicOrder[];
}

const flattenOptions = (config: MenuConfig): Record<string, number> => {
  const options: Record<string, number> = {};

  Object.values(config).forEach((group) => {
    Object.entries(group).forEach(([optionId, quantity]) => {
      if (quantity > 0) options[optionId] = quantity;
    });
  });

  return options;
};

export const toPublicOrderFile = (orders: Order[]): PublicOrderFile => ({
  schemaVersion: 1,
  currency: "BDT",
  moneyUnit: "poisha",
  orders: orders.map((order) => ({
    id: order.id,
    createdAt: order.createdAt,
    paymentMethod: order.paymentMethod,
    coupon: {
      codeEntered: order.couponCode ?? order.breakdown.couponCodeEntered ?? null,
      applied: order.couponApplied ?? order.breakdown.couponApplied ?? false,
      rejectReason:
        order.couponRejectReason ?? order.breakdown.couponRejectReason ?? null,
    },
    lines: order.items.map((item) => ({
      qty: item.quantity,
      options: flattenOptions(item.config),
    })),
    totals: {
      subtotal: order.breakdown.subtotal,
      extraDiscount: order.breakdown.extraDiscount,
      comboDiscount: order.breakdown.conditionalDiscount,
      cartDiscount: order.breakdown.promoDiscount,
      appliedDiscount: order.breakdown.appliedPromo,
      discountedSubtotal: order.breakdown.discountedSubtotal,
      vat: order.breakdown.vat,
      payable: order.breakdown.payable,
    },
  })),
});

export const downloadOrdersFile = (orders: Order[]): void => {
  const payload = toPublicOrderFile(orders);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = "orders.json";
  anchor.click();
  URL.revokeObjectURL(url);
};
