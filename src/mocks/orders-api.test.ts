
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { setupServer } from "msw/node";

import type { Order } from "../types/order.types";

import { handlers } from "./handlers";
import { resetReservationStore } from "./reservation-store";

const server = setupServer(...handlers);

interface OrdersApiResponse {
  success: boolean;
  data: {
    orders: Order[];
    total: number;
  };
  serverTime: string;
}

const getOrdersRequest = async (): Promise<Response> => {
  return fetch("http://localhost/api/orders");
};

const createTestReservation = async (): Promise<void> => {
  const response = await fetch(
    "http://localhost/api/reservations",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        idempotencyKey: "orders-test-reservation",
        config: {
          bread: {
            toast: 1,
          },
          eggs: {
            fried: 2,
          },
          protein: {
            sausage: 1,
          },
        },
        quantity: 1,
      }),
    }
  );

  if (!response.ok) {
    throw new Error("Unable to create test reservation.");
  }
};

const checkoutTestReservation = async (): Promise<Order> => {
  const response = await fetch(
    "http://localhost/api/checkout",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        idempotencyKey: "orders-test-checkout",
        paymentMethod: "card",
      }),
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error("Unable to complete test checkout.");
  }

  return result.data.order as Order;
};

describe("GET /api/orders", () => {
  beforeAll(() => {
    server.listen();
  });

  beforeEach(() => {
    resetReservationStore();
  });

  afterAll(() => {
    server.close();
  });

  it("should return seeded historical orders", async () => {
    const response = await getOrdersRequest();

    const result =
      (await response.json()) as OrdersApiResponse;

    expect(response.status).toBe(200);
    expect(result.success).toBe(true);

    expect(result.data.total).toBe(6);
    expect(result.data.orders).toHaveLength(6);

    expect(
      result.data.orders.some(
        (order) => order.id === "ORD-1001"
      )
    ).toBe(true);
  });

  it("should return orders sorted by creation date", async () => {
    const response = await getOrdersRequest();

    const result =
      (await response.json()) as OrdersApiResponse;

    const timestamps = result.data.orders.map(
      (order) => new Date(order.createdAt).getTime()
    );

    expect(timestamps).toEqual(
      [...timestamps].sort((a, b) => b - a)
    );
  });

  it("should preserve historical price breakdown", async () => {
    const response = await getOrdersRequest();

    const result =
      (await response.json()) as OrdersApiResponse;

    const historicalOrder = result.data.orders.find(
      (order) => order.id === "ORD-1001"
    );

    expect(historicalOrder).toBeDefined();

    expect(historicalOrder?.total).toBe(
      historicalOrder?.breakdown.payable
    );

    expect(historicalOrder?.breakdown.basePrice).toBe(
      25000
    );
  });

  it("should include a newly completed checkout in order history", async () => {
    await createTestReservation();

    const createdOrder = await checkoutTestReservation();

    const response = await getOrdersRequest();

    const result =
      (await response.json()) as OrdersApiResponse;

    expect(response.status).toBe(200);
    expect(result.data.total).toBe(7);

    const savedOrder = result.data.orders.find(
      (order) => order.id === createdOrder.id
    );

    expect(savedOrder).toBeDefined();
    expect(savedOrder?.paymentMethod).toBe("card");
    expect(savedOrder?.status).toBe("paid");

    expect(savedOrder?.total).toBe(
      createdOrder.breakdown.payable
    );
  });

  it("should persist order data in localStorage when available", async () => {
    await createTestReservation();

    await checkoutTestReservation();

    const storedValue = localStorage.getItem(
      "smart-canteen:orders:v2"
    );

    expect(storedValue).not.toBeNull();

    const records = JSON.parse(storedValue ?? "[]");

    expect(
      records.some(
        (record: { order: Order }) =>
          record.order.id === "ORD-1007"
      )
    ).toBe(true);
  });

  it("should return historical orders when cart is empty", async () => {
    const response = await getOrdersRequest();

    const result =
      (await response.json()) as OrdersApiResponse;

    expect(response.status).toBe(200);
    expect(result.data.orders.length).toBeGreaterThan(0);
  });

  it("should return server time", async () => {
    const response = await getOrdersRequest();

    const result =
      (await response.json()) as OrdersApiResponse;

    expect(result.serverTime).toBeTruthy();

    expect(
      Number.isNaN(new Date(result.serverTime).getTime())
    ).toBe(false);
  });
});
