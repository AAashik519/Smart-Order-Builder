
import {
  describe,
  expect,
  it,
} from "vitest";

import type { CartItem } from "../../types/cart.types.ts";
import type { Order } from "../../types/order.types.ts";

import {
  getBestSellingOption,
  getOrderAnalyticsSummary,
  getOrderCount,
  getPaymentMethodStats,
  getTotalRevenue,
} from "./order-analytics";

const createItem = (
  config: CartItem["config"],
  quantity = 1,
): CartItem =>
  ({
    id: crypto.randomUUID(),
    reservationId: "reservation-1",
    config,
    quantity,
    allocation: [],
    status: "active",
    expiresAt: "2026-11-26T10:00:00.000Z",
  }) satisfies CartItem;

const createOrder = (
  id: string,
  total: number,
  paymentMethod: Order["paymentMethod"],
  items: CartItem[],
): Order =>
  ({
    id,
    items,
    paymentMethod,
    status: "paid",
    breakdown: {} as Order["breakdown"],
    total,
    createdAt: "2026-11-26T10:00:00.000Z",
  }) satisfies Order;

const orders: Order[] = [
  createOrder(
    "order-1",
    32550,
    "card",
    [
      createItem(
        {
          eggs: { fried: 2 },
          protein: { sausage: 1 },
        },
        2,
      ),
    ],
  ),
  createOrder(
    "order-2",
    46200,
    "bkash",
    [
      createItem({
        eggs: { fried: 3 },
        protein: { tofu: 1 },
      }),
    ],
  ),
  createOrder(
    "order-3",
    25000,
    "cash",
    [
      createItem({
        eggs: { scrambled: 1 },
      }),
    ],
  ),
];

describe("Order Analytics", () => {
  it("should calculate the total paid order count", () => {
    expect(getOrderCount(orders)).toBe(3);
  });

  it("should calculate total revenue in poisha", () => {
    expect(getTotalRevenue(orders)).toBe(103750);
  });

  it("should calculate the best-selling option including item quantity", () => {
    expect(getBestSellingOption(orders)).toEqual({
      optionId: "fried",
      quantity: 7,
    });
  });

  it("should return null when there are no option sales", () => {
    const emptyOrders = [
      createOrder("empty-order", 25000, "card", [
        createItem({}),
      ]),
    ];

    expect(getBestSellingOption(emptyOrders)).toBeNull();
  });

  it("should calculate payment method statistics", () => {
    expect(getPaymentMethodStats(orders)).toEqual({
      card: {
        orders: 1,
        revenue: 32550,
      },
      bkash: {
        orders: 1,
        revenue: 46200,
      },
      cash: {
        orders: 1,
        revenue: 25000,
      },
    });
  });

  it("should return an empty summary for no orders", () => {
    expect(getOrderAnalyticsSummary([])).toEqual({
      orderCount: 0,
      totalRevenue: 0,
      bestSellingOption: null,
      paymentMethodStats: {
        card: { orders: 0, revenue: 0 },
        bkash: { orders: 0, revenue: 0 },
        cash: { orders: 0, revenue: 0 },
      },
    });
  });

  it("should return an empty result when no paid orders exist", () => {
const unpaidOrder = {
  ...orders[0],
  status: "unpaid",
} as unknown as Order;

    expect(getOrderCount([unpaidOrder])).toBe(0);
    expect(getTotalRevenue([unpaidOrder])).toBe(0);
    expect(getBestSellingOption([unpaidOrder])).toBeNull();
  });

  it("should return the combined analytics summary", () => {
    const result = getOrderAnalyticsSummary(orders);

    expect(result.orderCount).toBe(3);
    expect(result.totalRevenue).toBe(103750);
    expect(result.bestSellingOption?.optionId).toBe("fried");
  });
});
