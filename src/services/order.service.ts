
import type { Order } from "../types/order.types.ts";

export interface OrdersResponse {
  orders: Order[];
  total: number;
  serverTime: string;
}

interface OrdersApiResponse {
  success: boolean;
  data: {
    orders: Order[];
    total: number;
  };
  serverTime: string;
  message?: string;
}

const getErrorMessage = async (
  response: Response,
): Promise<string> => {
  try {
    const body = (await response.json()) as {
      message?: string;
    };

    return body.message ?? "Failed to fetch orders.";
  } catch {
    return "Failed to fetch orders.";
  }
};

export const getOrders = async (): Promise<OrdersResponse> => {
  const response = await fetch("/api/orders");

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const result = (await response.json()) as OrdersApiResponse;

  if (!result.success || !result.data) {
    throw new Error(result.message ?? "Failed to fetch orders.");
  }

  return {
    orders: result.data.orders,
    total: result.data.total,
    serverTime: result.serverTime,
  };
};
