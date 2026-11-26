
import { useState } from "react";

import type { Order } from "../../types/order.types.ts";
import type { Menu } from "../../types/menu.types";
import { downloadOrdersFile } from "../../utils/orders/public-order";

interface OrderHistoryProps {
  orders: Order[];
  total: number;
  isLoading: boolean;
  error: string | null;
  menu: Menu;
  onRefresh: () => Promise<void>;
}

const formatMoney = (amount: number): string =>
  `৳${(amount / 100).toFixed(2)}`;

const formatDate = (date: string): string => {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return parsedDate.toLocaleString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatPaymentMethod = (method: Order["paymentMethod"]): string => {
  const labels: Record<Order["paymentMethod"], string> = {
    card: "Card",
    bkash: "bKash",
    cash: "Cash",
  };

  return labels[method];
};

const getOrderOptions = (
  order: Order,
  menu: Menu,
): string[] => {
  return order.items.flatMap((item) =>
    menu.groups.flatMap((group) =>
      group.options.flatMap((option) => {
        const quantity =
          item.config[group.id]?.[option.id] ?? 0;

        return quantity > 0
          ? [`${option.name} × ${quantity}`]
          : [];
      }),
    ),
  );
};

const OrderHistory = ({
  orders,
  total,
  isLoading,
  error,
  menu,
  onRefresh,
}: OrderHistoryProps) => {
  const [expandedOrderIds, setExpandedOrderIds] = useState<
    Set<string>
  >(new Set());

  const handleToggleOrder = (orderId: string): void => {
    setExpandedOrderIds((previous) => {
      const next = new Set(previous);

      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }

      return next;
    });
  };

  return (
    <section
      id="order-history"
      className="mt-12 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm md:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">
            YOUR ACTIVITY
          </p>

          <h2 className="mt-1 text-xl font-extrabold text-gray-900 md:text-2xl">
            Order History
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Review your previously completed orders.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-brand-light px-3 py-1.5 text-xs font-bold text-brand">
            {total} orders
          </span>

          <button
            type="button"
            onClick={() => downloadOrdersFile(orders)}
            disabled={orders.length === 0}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            Download orders.json
          </button>

          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={isLoading}
            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <div
          className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4"
          role="alert"
        >
          <p className="text-sm text-red-700">
            {error}
          </p>

          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={isLoading}
            className="mt-2 text-sm font-bold text-red-700 underline disabled:opacity-50"
          >
            Try again
          </button>
        </div>
      )}

      {isLoading && orders.length === 0 ? (
        <div
          className="mt-6 rounded-xl bg-gray-50 p-8 text-center"
          role="status"
        >
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />

          <p className="mt-3 text-sm text-gray-500">
            Loading your orders...
          </p>
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-6 rounded-xl bg-gray-50 px-5 py-10 text-center">
          <p className="text-4xl">🧾</p>

          <h3 className="mt-3 font-bold text-gray-800">
            No orders yet
          </h3>

          <p className="mt-1 text-sm text-gray-500">
            Your completed orders will appear here.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((order) => {
            const isExpanded = expandedOrderIds.has(order.id);
            const totalMeals = order.items.reduce(
              (sum, item) => sum + item.quantity,
              0,
            );

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-xl border border-gray-200"
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  aria-controls={`order-details-${order.id}`}
                  onClick={() => handleToggleOrder(order.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-4 p-4 text-left transition hover:bg-gray-50 md:p-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-all text-sm font-bold text-gray-900">
                        {order.id}
                      </h3>

                      <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
                        Paid
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-gray-500">
                      {formatDate(order.createdAt)}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {formatPaymentMethod(order.paymentMethod)}
                      {" · "}
                      {totalMeals} meal{totalMeals === 1 ? "" : "s"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-brand">
                      {formatMoney(order.total)}
                    </span>

                    <span
                      className="text-sm text-gray-400"
                      aria-hidden="true"
                    >
                      {isExpanded ? "▲" : "▼"}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div
                    id={`order-details-${order.id}`}
                    className="border-t border-gray-100 bg-gray-50 p-4 md:p-5"
                  >
                    <h4 className="text-sm font-bold text-gray-800">
                      Order items
                    </h4>

                    <div className="mt-3 space-y-2">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg bg-white p-3"
                        >
                          <div className="flex justify-between gap-3 text-sm">
                            <span className="font-semibold text-gray-800">
                              Breakfast
                            </span>

                            <span className="text-gray-500">
                              Quantity: {item.quantity}
                            </span>
                          </div>

                          <div className="mt-2 space-y-1">
                            {getOrderOptions(
                              { ...order, items: [item] },
                              menu,
                            ).map((option) => (
                              <p
                                key={option}
                                className="text-xs text-gray-500"
                              >
                                {option}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 space-y-2 border-t border-gray-200 pt-4 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-500">
                          Subtotal
                        </span>

                        <span className="font-medium">
                          {formatMoney(order.breakdown.subtotal)}
                        </span>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-gray-500">
                          VAT
                        </span>

                        <span className="font-medium">
                          {formatMoney(order.breakdown.vat)}
                        </span>
                      </div>

                      <div className="flex justify-between border-t border-gray-200 pt-3">
                        <span className="font-bold text-gray-800">
                          Total paid
                        </span>

                        <span className="font-extrabold text-brand">
                          {formatMoney(order.total)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default OrderHistory;
