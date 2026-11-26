
import type {
  Menu,
  MenuRule,
  Ingredient,
} from "../types/menu.types";

const API_BASE_URL = "/api";

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

const fetchApi = async <T>(endpoint: string): Promise<T> => {
  const response = await fetch(`${API_BASE_URL}${endpoint}`);

  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }

  const result: ApiResponse<T> = await response.json();

  if (!result.success) {
    throw new Error("Something went wrong while fetching data.");
  }

  return result.data;
};

export const menuService = {
  getMenu: () => fetchApi<Menu>("/menu"),
  getIngredients: () => fetchApi<Ingredient[]>("/ingredients"),
  getRules: () => fetchApi<MenuRule[]>("/rules"),
  getPromos: () => fetchApi("/promos"),
  getPricingRules: () => fetchApi("/pricing-rules"),
};
