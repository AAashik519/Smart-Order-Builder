
import { useCallback, useMemo, useState } from "react";

import type { Menu, Ingredient } from "../types/menu.types";

import {
  getIngredientRequirements,
  checkIngredientStock,
  formatShortages,
} from "../utils/stock/stock";

import type {
  MenuConfig,
} from "../utils/validation/validation.types";

import type {
  IngredientRequirement,
} from "../utils/stock/stock.types";

interface OptionAvailability {
  canAdd: boolean;
  remaining: number | null;
  message?: string;
}

const EMPTY_ALLOCATION: IngredientRequirement[] = [];

export const useMenuConfig = (
  menu: Menu | null,
  ingredients: Ingredient[],
  itemQuantity = 1,
  existingAllocation: IngredientRequirement[] = EMPTY_ALLOCATION
) => {
  const [config, setConfig] = useState<MenuConfig>({});
  const [stockError, setStockError] = useState<string | null>(
    null
  );

  const ingredientRequirements = useMemo(
    () =>
      menu
        ? getIngredientRequirements(
            config,
            menu.groups,
            itemQuantity
          )
        : [],
    [config, menu, itemQuantity]
  );

  const stockCheck = useMemo(
    () =>
      checkIngredientStock(
        ingredientRequirements,
        ingredients,
        existingAllocation
      ),
    [
      ingredientRequirements,
      ingredients,
      existingAllocation,
    ]
  );

  const optionAvailability = useMemo(() => {
    if (!menu) {
      return {} as Record<string, OptionAvailability>;
    }

    const availability: Record<
      string,
      OptionAvailability
    > = {};

    menu.groups.forEach((group) => {
      group.options.forEach((option) => {
        const currentQuantity =
          config[group.id]?.[option.id] ?? 0;

        const nextConfig: MenuConfig = {
          ...config,
          [group.id]: {
            ...config[group.id],
            [option.id]: currentQuantity + 1,
          },
        };

        const nextRequirements = getIngredientRequirements(
          nextConfig,
          menu.groups,
          itemQuantity
        );

        const nextStockCheck = checkIngredientStock(
          nextRequirements,
          ingredients,
          existingAllocation
        );

        let remaining: number | null = null;

        if (option.ingredients.length > 0) {
          remaining = nextStockCheck.isAvailable ? 1 : 0;

          if (nextStockCheck.isAvailable) {
            for (let extra = 2; extra <= 40; extra += 1) {
              const furtherConfig: MenuConfig = {
                ...config,
                [group.id]: {
                  ...config[group.id],
                  [option.id]: currentQuantity + extra,
                },
              };

              const furtherCheck = checkIngredientStock(
                getIngredientRequirements(
                  furtherConfig,
                  menu.groups,
                  itemQuantity,
                ),
                ingredients,
                existingAllocation,
              );

              if (!furtherCheck.isAvailable) break;

              remaining = extra;
            }
          }
        }

        availability[option.id] = {
          canAdd: remaining === null || remaining > 0,
          remaining,
          message: nextStockCheck.isAvailable
            ? undefined
            : formatShortages(nextStockCheck.shortages),
        };
      });
    });

    return availability;
  }, [
    menu,
    config,
    ingredients,
    itemQuantity,
    existingAllocation,
  ]);

  const updateQuantity = useCallback(
    (
      groupId: string,
      optionId: string,
      quantity: number
    ): boolean => {
      if (!menu) {
        return false;
      }

      const nextQuantity = Math.max(0, quantity);

      const nextConfig: MenuConfig = {
        ...config,
        [groupId]: {
          ...config[groupId],
          [optionId]: nextQuantity,
        },
      };

      const nextRequirements = getIngredientRequirements(
        nextConfig,
        menu.groups,
        itemQuantity
      );

      const nextStockCheck = checkIngredientStock(
        nextRequirements,
        ingredients,
        existingAllocation
      );

      if (!nextStockCheck.isAvailable) {
        setStockError(formatShortages(nextStockCheck.shortages));

        return false;
      }

      setConfig(nextConfig);
      setStockError(null);

      return true;
    },
    [
      menu,
      config,
      ingredients,
      itemQuantity,
      existingAllocation,
    ]
  );

  const setConfiguration = useCallback(
    (nextConfig: MenuConfig): void => {
      setConfig(nextConfig);
      setStockError(null);
    },
    []
  );

  const resetConfiguration = useCallback((): void => {
    setConfig({});
    setStockError(null);
  }, []);

  const selectedItems = useMemo(() => {
    if (!menu) {
      return [];
    }

    return menu.groups.flatMap((group) =>
      group.options.flatMap((option) => {
        const quantity =
          config[group.id]?.[option.id] ?? 0;

        return quantity > 0
          ? [
              {
                ...option,
                quantity,
                groupName: group.name,
              },
            ]
          : [];
      })
    );
  }, [menu, config]);

  const subtotal = useMemo(() => {
    if (!menu) {
      return 0;
    }

    return (
      menu.basePrice +
      selectedItems.reduce(
        (total, item) =>
          total + item.price * item.quantity,
        0
      )
    );
  }, [menu, selectedItems]);

  return {
    config,
    updateQuantity,
    setConfiguration,
    resetConfiguration,
    selectedItems,
    subtotal,
    ingredientRequirements,
    stockCheck,
    stockError,
    optionAvailability,
  };
};
