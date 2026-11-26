
import type {
  CreateOrderInput,
  CreateOrderResult,
  PaymentMethod,
  Order,
} from "../../types/order.types";

const PAYMENT_METHODS: PaymentMethod[] = [
  "card",
  "bkash",
  "cash",
];

export const createOrder = (
  input: CreateOrderInput
): CreateOrderResult => {
  if (!input.orderId.trim()) {
    return {
      success: false,
      message: "Invalid order ID.",
    };
  }

  if (!PAYMENT_METHODS.includes(input.paymentMethod)) {
    return {
      success: false,
      message: "Invalid payment method.",
    };
  }

  const createdAt = new Date(input.createdAt);

  if (Number.isNaN(createdAt.getTime())) {
    return {
      success: false,
      message: "Invalid order creation time.",
    };
  }

  if (!Array.isArray(input.items)) {
    return {
      success: false,
      message: "Invalid cart items.",
    };
  }

  const activeItems = input.items.filter(
    (item) => item.status === "active"
  );

  if (activeItems.length === 0) {
    return {
      success: false,
      message: "No active reservations available for checkout.",
    };
  }

  if (
    !Number.isSafeInteger(input.breakdown.payable) ||
    input.breakdown.payable < 0
  ) {
    return {
      success: false,
      message: "Invalid order price.",
    };
  }

  const order: Order = {
    id: input.orderId,
    items: structuredClone(activeItems),
    paymentMethod: input.paymentMethod,
    status: "paid",
    breakdown: structuredClone(input.breakdown),
    total: input.breakdown.payable,
    createdAt: createdAt.toISOString(),
    couponCode: input.breakdown.couponCodeEntered ?? null,
    couponApplied: input.breakdown.couponApplied ?? false,
    couponRejectReason: input.breakdown.couponRejectReason ?? null,
  };

  return {
    success: true,
    order,
  };
};
