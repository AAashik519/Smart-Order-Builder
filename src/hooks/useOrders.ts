
import { useCallback, useEffect, useState } from "react";
import { getOrders } from "../services/order.service";
import type { Order } from "../types/order.types.ts";

interface UseOrdersReturn {
  orders: Order[];
  total: number;
  serverTime: string | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong while fetching orders.";
};

export const useOrders = (): UseOrdersReturn => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [serverTime, setServerTime] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await getOrders();

      setOrders(response.orders);
      setTotal(response.total);
      setServerTime(response.serverTime);
    } catch (error: unknown) {
      setError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    orders,
    total,
    serverTime,
    isLoading,
    error,
    refresh,
  };
};
