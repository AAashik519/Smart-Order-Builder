
import type { CartItem } from "./cart.types.ts";
import type { PriceBreakdown } from "../utils/pricing/pricing.types";

export type PaymentMethod = "card" | "bkash" | "cash";

export type OrderStatus = "paid";

export interface Order {
  id: string;
  items: CartItem[];
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  breakdown: PriceBreakdown;
  total: number;
  createdAt: string;
  couponCode?: string | null;
  couponApplied?: boolean;
  couponRejectReason?: string | null;
}

export interface CreateOrderInput {
  orderId: string;
  items: CartItem[];
  paymentMethod: PaymentMethod;
  breakdown: PriceBreakdown;
  createdAt: string;
}

export type CreateOrderResult =
  | {
      success: true;
      order: Order;
    }
  | {
      success: false;
      message: string;
    };
