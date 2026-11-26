
import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import type { CartItem } from "../../types/cart.types.ts";
import type { Menu } from "../../types/menu.types";

import CartSummary from "./CartSummary";

const menu: Menu = {
  id: "breakfast",
  name: "Build Your Breakfast",
  basePrice: 25000,
  groups: [
    {
      id: "eggs",
      name: "Eggs",
      min: 0,
      max: 6,
      options: [
        {
          id: "fried",
          name: "Fried Egg",
          price: 3000,
          imageUrl: "",
          ingredients: [],
        },
      ],
    },
  ],
};

const cartItem: CartItem = {
  id: "cart-1",
  reservationId: "request-1",
  config: {
    eggs: {
      fried: 2,
    },
  },
  quantity: 1,
  allocation: [
    {
      ingredientId: "egg",
      quantity: 2,
    },
  ],
  status: "active",
  expiresAt: "2026-11-25T04:05:00.000Z",
};

const renderCartSummary = (
  overrides: Partial<
    React.ComponentProps<typeof CartSummary>
  > = {},
) => {
  const props: React.ComponentProps<
    typeof CartSummary
  > = {
    items: [
      {
        id: "fried",
        name: "Fried Egg",
        price: 3000,
        quantity: 2,
        groupName: "Eggs",
      },
    ],
    basePrice: 25000,
    subtotal: 31000,
    pricePreview: null,
    priceLoading: false,
    priceError: null,
    onRetryPrice: vi.fn(),
    reservedItems: [],
    menu,
    isMutating: false,
    isEditing: false,
    canSaveToCart: true,
    onSaveToCart: vi.fn().mockResolvedValue(undefined),
    onCancelEdit: vi.fn(),
    onEditCartItem: vi.fn(),
    onRemoveCartItem: vi.fn().mockResolvedValue(undefined),
    onCheckout: vi.fn().mockResolvedValue(undefined),
    isCheckingOut: false,
    checkoutError: null,
    order: null,
    orderCount: 0,
    ...overrides,
  };

  return {
    ...render(<CartSummary {...props} />),
    props,
  };
};

describe("CartSummary", () => {
  it("should render current selection", () => {
    renderCartSummary();

    expect(
      screen.getByText("Your breakfast"),
    ).toBeTruthy();

    expect(
      screen.getByText("Fried Egg"),
    ).toBeTruthy();

    expect(
      screen.getByRole("button", {
        name: "Add breakfast to cart",
      }),
    ).toBeTruthy();
  });

  it("should call add to cart handler", () => {
    const onSaveToCart = vi.fn().mockResolvedValue(undefined);

    renderCartSummary({
      onSaveToCart,
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Add breakfast to cart",
      }),
    );

    expect(onSaveToCart).toHaveBeenCalledTimes(1);
  });

  it("should disable add button when configuration is invalid", () => {
    renderCartSummary({
      canSaveToCart: false,
    });

    expect(
      screen.getByRole("button", {
        name: "Add breakfast to cart",
      }).hasAttribute("disabled"),
    ).toBe(true);
  });

  it("should show editing actions", () => {
    const onCancelEdit = vi.fn();

    renderCartSummary({
      isEditing: true,
      onCancelEdit,
    });

    expect(
      screen.getByRole("button", {
        name: "Save changes",
      }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Cancel editing",
      }),
    );

    expect(onCancelEdit).toHaveBeenCalledTimes(1);
  });

  it("should render reserved cart item", () => {
    renderCartSummary({
      reservedItems: [cartItem],
    });

    expect(
      screen.getByText("Reserved cart"),
    ).toBeTruthy();

    expect(
      screen.getByText("Fried Egg × 2"),
    ).toBeTruthy();

    expect(
      screen.getByText("Reserved"),
    ).toBeTruthy();
  });

  it("should call edit handler for active reservation", () => {
    const onEditCartItem = vi.fn();

    renderCartSummary({
      reservedItems: [cartItem],
      onEditCartItem,
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Edit reservation cart-1",
      }),
    );

    expect(onEditCartItem).toHaveBeenCalledWith(cartItem);
  });

  it("should call remove handler for reservation", () => {
    const onRemoveCartItem = vi.fn().mockResolvedValue(undefined);

    renderCartSummary({
      reservedItems: [cartItem],
      onRemoveCartItem,
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove reservation cart-1",
      }),
    );

    expect(onRemoveCartItem).toHaveBeenCalledWith("cart-1");
  });

  it("should not allow editing expired reservation", () => {
    const expiredItem: CartItem = {
      ...cartItem,
      status: "expired",
    };

    renderCartSummary({
      reservedItems: [expiredItem],
    });

    expect(
      screen.getByRole("button", {
        name: "Edit reservation cart-1",
      }).hasAttribute("disabled"),
    ).toBe(true);
  });

  it("should render payment methods", () => {
    renderCartSummary();

    expect(
      screen.getByRole("button", { name: "Card" }),
    ).toBeTruthy();

    expect(
      screen.getByRole("button", { name: "bKash" }),
    ).toBeTruthy();

    expect(
      screen.getByRole("button", { name: "Cash" }),
    ).toBeTruthy();
  });

  it("should select the chosen payment method", () => {
    renderCartSummary();

    const bkashButton = screen.getByRole("button", {
      name: "bKash",
    });

    fireEvent.click(bkashButton);

    expect(bkashButton.getAttribute("aria-pressed")).toBe("true");
    expect(
      screen.getByRole("button", { name: "Card" }).getAttribute(
        "aria-pressed",
      ),
    ).toBe("false");
  });

  it("should disable checkout when there are no reservations", () => {
    renderCartSummary();

    expect(
      screen.getByRole("button", {
        name: "Place order →",
      }).hasAttribute("disabled"),
    ).toBe(true);
  });

  it("should disable checkout while checkout is processing", () => {
    renderCartSummary({
      reservedItems: [cartItem],
      isCheckingOut: true,
    });

    expect(
      screen.getByRole("button", {
        name: "Processing order...",
      }).hasAttribute("disabled"),
    ).toBe(true);
  });

  it("should display checkout error", () => {
    renderCartSummary({
      checkoutError: "No active reservations available for checkout.",
    });

    expect(
      screen.getByText("Checkout failed"),
    ).toBeTruthy();

    expect(
      screen.getByText(
        "No active reservations available for checkout.",
      ),
    ).toBeTruthy();
  });

  it("should display completed order count", () => {
    renderCartSummary({
      orderCount: 3,
    });

    expect(
      screen.getByText(/3 completed orders/),
    ).toBeTruthy();
  });
});
