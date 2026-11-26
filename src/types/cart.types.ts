import type { IngredientRequirement } from "../utils/stock/stock.types.ts";
import type { MenuConfig } from "../utils/validation/validation.types.ts";

 

export type CartItemStatus = "active" | "expired";

export interface CartItem {
  id: string;
  reservationId: string;
  config: MenuConfig;
  quantity: number;
  allocation: IngredientRequirement[];
  status: CartItemStatus;
  expiresAt: string;
}

export interface AddToCartRequest {
  idempotencyKey: string;
  config: MenuConfig;
  quantity: number;
}

export interface ReservationResponse {
  success: boolean;
  item?: CartItem;
  message?: string;
  serverTime: string;
}

export interface CartState {
  items: CartItem[];
}
