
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
import type { Order } from "../../types/order.types.ts";

import OrderHistory from "./OrderHistory";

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

const order: Order = {
  id: "order-123",
  items: [cartItem],
  paymentMethod: "card",
  status: "paid",
  breakdown: {
    basePrice: 25000,
    optionsTotal: 6000,
    extraDiscount: 0,
    conditionalDiscount: 0,
    itemSubtotal: 31000,
    subtotal: 31000,
    promoDiscount: 0,
    appliedPromo: null,
    discountedSubtotal: 31000,
    vat: 1550,
    payable: 32550,
  },
  total: 32550,
  createdAt: "2026-11-25T10:00:00.000Z",
};

const renderOrderHistory = (
  overrides: Partial<
    React.ComponentProps<typeof OrderHistory>
  > = {},
) => {
  const props: React.ComponentProps<
    typeof OrderHistory
  > = {
    orders: [],
    total: 0,
    isLoading: false,
    error: null,
    menu,
    onRefresh: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };

  return {
    ...render(<OrderHistory {...props} />),
    props,
  };
};

describe("OrderHistory", () => {
  it("should render the order history heading", () => {
    renderOrderHistory();

    expect(
      screen.getByRole("heading", {
        name: "Order History",
      }),
    ).toBeTruthy();
  });

  it("should show empty state when there are no orders", () => {
    renderOrderHistory();

    expect(
      screen.getByText("No orders yet"),
    ).toBeTruthy();
  });

  it("should show loading state", () => {
    renderOrderHistory({
      isLoading: true,
    });

    expect(
      screen.getByRole("status"),
    ).toBeTruthy();
  });

  it("should render order information", () => {
    renderOrderHistory({
      orders: [order],
      total: 1,
    });

    expect(
      screen.getByText("order-123"),
    ).toBeTruthy();

    expect(
      screen.getByText("Paid"),
    ).toBeTruthy();

expect(
  screen.getByText(/Card/),
).toBeTruthy();

    expect(
      screen.getByText("৳325.50"),
    ).toBeTruthy();
  });

  it("should expand order details", () => {
    renderOrderHistory({
      orders: [order],
      total: 1,
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /order-123/,
      }),
    );

    expect(
      screen.getByText("Order items"),
    ).toBeTruthy();

    expect(
      screen.getByText("Fried Egg × 2"),
    ).toBeTruthy();

    expect(
      screen.getByText("৳310.00"),
    ).toBeTruthy();
  });

  it("should collapse order details", () => {
    renderOrderHistory({
      orders: [order],
      total: 1,
    });

    const orderButton = screen.getByRole("button", {
      name: /order-123/,
    });

    fireEvent.click(orderButton);

    expect(
      screen.getByText("Order items"),
    ).toBeTruthy();

    fireEvent.click(orderButton);

    expect(
      screen.queryByText("Order items"),
    ).toBeNull();
  });

  it("should call refresh handler", () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);

    renderOrderHistory({
      onRefresh,
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Refresh",
      }),
    );

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("should display API error", () => {
    renderOrderHistory({
      error: "Unable to fetch orders.",
    });

    expect(
      screen.getByRole("alert"),
    ).toBeTruthy();

    expect(
      screen.getByText("Unable to fetch orders."),
    ).toBeTruthy();
  });

  it("should allow retry after an error", () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);

    renderOrderHistory({
      error: "Unable to fetch orders.",
      onRefresh,
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Try again",
      }),
    );

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("should disable refresh while loading", () => {
    renderOrderHistory({
      isLoading: true,
      orders: [order],
      total: 1,
    });

    expect(
      screen.getByRole("button", {
        name: "Refreshing...",
      }).hasAttribute("disabled"),
    ).toBe(true);
  });
});
