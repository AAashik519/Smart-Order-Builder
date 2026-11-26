
import type { Order } from "../../types/order.types.ts";

import type {
  BestSellingOption,
  OrderAnalyticsSummary,
  PaymentMethodStat,
} from "../../types/ai.types.ts";

const getPaidOrders = (orders: Order[]): Order[] =>
  orders.filter((order) => order.status === "paid");

export const getOrderCount = (orders: Order[]): number =>
  getPaidOrders(orders).length;

export const getTotalRevenue = (orders: Order[]): number =>
  getPaidOrders(orders).reduce(
    (total, order) => total + order.total,
    0,
  );

export const getBestSellingOption = (
  orders: Order[],
): BestSellingOption | null => {
  const optionSales = new Map<string, number>();

  getPaidOrders(orders).forEach((order) => {
    order.items.forEach((item) => {
      Object.values(item.config).forEach((groupOptions) => {
        Object.entries(groupOptions).forEach(
          ([optionId, quantity]) => {
            if (quantity <= 0) {
              return;
            }

            const soldQuantity = quantity * item.quantity;

            optionSales.set(
              optionId,
              (optionSales.get(optionId) ?? 0) + soldQuantity,
            );
          },
        );
      });
    });
  });

  if (optionSales.size === 0) {
    return null;
  }

  const [optionId, quantity] = [...optionSales.entries()].sort(
    ([idA, quantityA], [idB, quantityB]) =>
      quantityB - quantityA || idA.localeCompare(idB),
  )[0];

  return {
    optionId,
    quantity,
  };
};

export const getPaymentMethodStats = (
  orders: Order[],
): Record<Order["paymentMethod"], PaymentMethodStat> => {
  const stats: Record<
    Order["paymentMethod"],
    PaymentMethodStat
  > = {
    card: { orders: 0, revenue: 0 },
    bkash: { orders: 0, revenue: 0 },
    cash: { orders: 0, revenue: 0 },
  };

  getPaidOrders(orders).forEach((order) => {
    const paymentStat = stats[order.paymentMethod];

    paymentStat.orders += 1;
    paymentStat.revenue += order.total;
  });

  return stats;
};

export const getAverageOrderValue = (orders: Order[]): number | null => {
  const paid = getPaidOrders(orders);

  if (paid.length === 0) return null;

  const revenue = getTotalRevenue(paid);

  return Math.round(revenue / paid.length);
};

export const getCouponRedemptionCount = (orders: Order[]): number =>
  getPaidOrders(orders).filter((order) => order.couponApplied === true).length;

export const dhakaDate = (isoTime: string): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(isoTime));

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Invalid order time.");
  }

  return `${year}-${month}-${day}`;
};

export const getOrdersOnDate = (
  orders: Order[],
  date: string,
): { date: string; orderCount: number; revenue: number } => {
  const matched = getPaidOrders(orders).filter(
    (order) => dhakaDate(order.createdAt) === date,
  );

  return {
    date,
    orderCount: matched.length,
    revenue: matched.reduce((total, order) => total + order.total, 0),
  };
};

export const getOrderAnalyticsSummary = (
  orders: Order[],
): OrderAnalyticsSummary => ({
  orderCount: getOrderCount(orders),
  totalRevenue: getTotalRevenue(orders),
  bestSellingOption: getBestSellingOption(orders),
  paymentMethodStats: getPaymentMethodStats(orders),
});
