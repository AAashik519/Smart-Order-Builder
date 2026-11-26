
import { useEffect, useState } from "react";
import { menuService } from "../services/menu.service";
import type {
  Menu,
  MenuRule,
  Ingredient,
} from "../types/menu.types";

export const useMenu = () => {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [rules, setRules] = useState<MenuRule[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadMenu = async () => {
      try {
        const [menuData, rulesData, ingredientData] = await Promise.all([
          menuService.getMenu(),
          menuService.getRules(),
          menuService.getIngredients(),
        ]);

        if (isMounted) {
          setMenu(menuData);
          setRules(rulesData);
          setIngredients(ingredientData);
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load menu."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadMenu();

    return () => {
      isMounted = false;
    };
  }, []);

  return {
    menu,
    rules,
    ingredients,
    loading,
    error,
  };
};
