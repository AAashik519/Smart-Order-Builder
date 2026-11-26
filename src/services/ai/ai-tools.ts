import type { Order } from "../../types/order.types.ts";

import {
  getAverageOrderValue,
  getBestSellingOption,
  getCouponRedemptionCount,
  getOrderCount,
  getOrdersOnDate,
  getPaymentMethodStats,
  getTotalRevenue,
} from "../../utils/analytics/order-analytics.ts";

export const CANNOT_ANSWER_MESSAGE =
  "I can't answer that from these orders. The file has no customer names, so I won't guess who the best customer is or invent any other fact.";

export const aiTools = [
  {
    type: "function",
    name: "getOrderCount",
    description: "Get the total number of paid orders.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "getTotalRevenue",
    description: "Get total revenue from paid orders in poisha.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "getBestSellingOption",
    description:
      "Find the best-selling menu option by units. Units are line quantity times option quantity.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "getPaymentMethodStats",
    description: "Get order count and revenue grouped by payment method.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "getAverageOrderValue",
    description: "Get the average payable value of paid orders, in poisha.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "getCouponRedemptionCount",
    description:
      "Count paid orders where the entered coupon was actually applied. A typed code that lost or expired does not count.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "getOrdersOnDate",
    description:
      "Count paid orders and revenue on one calendar date in Asia/Dhaka. date is YYYY-MM-DD.",
    parameters: {
      type: "object",
      properties: {
        date: { type: "string", description: "YYYY-MM-DD in Asia/Dhaka" },
      },
      required: ["date"],
    },
  },
  {
    type: "function",
    name: "cannotAnswerFromOrders",
    description:
      "Call this when the question cannot be answered from orders. Orders do not store customers. Never invent a person, a name, or a number.",
    parameters: {
      type: "object",
      properties: {
        reason: { type: "string" },
      },
      required: ["reason"],
    },
  },
] as const;

const isCustomerQuestion = (question: string): boolean =>
  /best customer|customer name|who is our customer|who bought the most/i.test(
    question,
  );

export const executeAITool = (
  name: string,
  orders: Order[],
  args: Record<string, unknown> = {},
) => {
  switch (name) {
    case "getOrderCount":
      return { orderCount: getOrderCount(orders) };

    case "getTotalRevenue":
      return {
        totalRevenue: getTotalRevenue(orders),
        currency: "BDT poisha",
      };

    case "getBestSellingOption":
      return getBestSellingOption(orders);

    case "getPaymentMethodStats":
      return getPaymentMethodStats(orders);

    case "getAverageOrderValue":
      return {
        averageOrderValue: getAverageOrderValue(orders),
        currency: "BDT poisha",
      };

    case "getCouponRedemptionCount":
      return { ordersWithCouponApplied: getCouponRedemptionCount(orders) };

    case "getOrdersOnDate": {
      const date = typeof args.date === "string" ? args.date : "";

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return {
          supported: false,
          message: "I need a date as YYYY-MM-DD.",
        };
      }

      return getOrdersOnDate(orders, date);
    }

    case "cannotAnswerFromOrders":
      return {
        supported: false,
        message: CANNOT_ANSWER_MESSAGE,
      };

    default:
      return {
        supported: false,
        message: CANNOT_ANSWER_MESSAGE,
      };
  }
};

export const replyForQuestion = (
  question: string,
): string | null => {
  if (isCustomerQuestion(question)) return CANNOT_ANSWER_MESSAGE;

  return null;
};
