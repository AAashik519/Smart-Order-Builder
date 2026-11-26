
import type { Order } from "./order.types.ts";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface AIAssistantProps {
  orders: Order[];
}

export interface BestSellingOption {
  optionId: string;
  quantity: number;
}

export interface PaymentMethodStat {
  orders: number;
  revenue: number;
}

export interface OrderAnalyticsSummary {
  orderCount: number;
  totalRevenue: number;
  bestSellingOption: BestSellingOption | null;
  paymentMethodStats: Record<
    "card" | "bkash" | "cash",
    PaymentMethodStat
  >;
}
