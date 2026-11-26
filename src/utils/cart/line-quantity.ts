export const CART_LINE_MIN = 1;
export const CART_LINE_MAX = 3;

export const lineQuantityError = (quantity: number): string | null => {
  if (
    !Number.isInteger(quantity) ||
    quantity < CART_LINE_MIN ||
    quantity > CART_LINE_MAX
  ) {
    return `Quantity must be from ${CART_LINE_MIN} to ${CART_LINE_MAX}.`;
  }

  return null;
};
