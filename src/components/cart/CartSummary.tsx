
import { useState } from "react";

import type { PricePreview } from "../../services/price.service";

import type { CartItem } from "../../types/cart.types.ts";
import type { Menu } from "../../types/menu.types";
import type {
  Order,
  PaymentMethod,
} from "../../types/order.types.ts";

interface SelectedMenuItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  groupName: string;
}

interface CartSummaryProps {
  items: SelectedMenuItem[];
  basePrice: number;
  subtotal: number;
  pricedSubtotal?: number | null;
  configPriceLoading?: boolean;

  pricePreview: PricePreview | null;
  priceLoading: boolean;
  priceError: string | null;
  onRetryPrice: () => void;

  reservedItems: CartItem[];
  menu: Menu;

  isMutating: boolean;
  isEditing: boolean;
  canSaveToCart: boolean;

  onSaveToCart: () => Promise<void>;
  onCancelEdit: () => void;
  onEditCartItem: (item: CartItem) => void;
  onRemoveCartItem: (itemId: string) => Promise<void>;

  onCheckout: (paymentMethod: PaymentMethod) => Promise<void>;
  isCheckingOut: boolean;
  checkoutError: string | null;
  order: Order | null;
  orderCount: number;
  lineQuantity?: number;
  onLineQuantityChange?: (quantity: number) => void;
  couponCode?: string;
  onCouponCodeChange?: (couponCode: string) => void;
  serverNow?: number;
}

const formatMoney = (amount: number): string =>
  `৳${(amount / 100).toFixed(2)}`;

const getSelectedOptions = (
  item: CartItem,
  menu: Menu,
): string[] => {
  return menu.groups.flatMap((group) =>
    group.options.flatMap((option) => {
      const quantity =
        item.config[group.id]?.[option.id] ?? 0;

      return quantity > 0
        ? [`${option.name} × ${quantity}`]
        : [];
    }),
  );
};

const CartSummary = ({
  items,
  basePrice,
  subtotal,
  pricedSubtotal = null,
  configPriceLoading = false,
  pricePreview,
  priceLoading,
  priceError,
  onRetryPrice,
  reservedItems,
  menu,
  isMutating,
  isEditing,
  canSaveToCart,
  onSaveToCart,
  onCancelEdit,
  onEditCartItem,
  onRemoveCartItem,
  onCheckout,
  isCheckingOut,
  checkoutError,
  order,
  orderCount,
  lineQuantity = 1,
  onLineQuantityChange,
  couponCode = "",
  onCouponCodeChange,
  serverNow,
}: CartSummaryProps) => {
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("card");

  const selectedOptionCount = items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  const reservedQuantity = reservedItems.reduce(
    (total, item) =>
      item.status === "active"
        ? total + item.quantity
        : total,
    0,
  );

  const activeReservations = reservedItems.filter(
    (item) => item.status === "active",
  );

  const breakdown = pricePreview?.breakdown;

  const canCheckout =
    activeReservations.length > 0 &&
    !priceLoading &&
    !priceError &&
    Boolean(pricePreview) &&
    !isMutating &&
    !isCheckingOut;

  return (
    <aside
      id="order-summary"
      className="sticky top-24 space-y-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
    >
      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">
            Your breakfast
          </h2>

          <span className="rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand">
            {selectedOptionCount} options
          </span>
        </div>

        <div className="mt-5 space-y-4">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">
              Breakfast base
            </span>

            <span className="font-semibold">
              {formatMoney(basePrice)}
            </span>
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl bg-gray-50 px-4 py-7 text-center">
              <p className="text-3xl">🥗</p>

              <p className="mt-2 text-sm font-semibold text-gray-700">
                Your meal is waiting
              </p>

              <p className="mt-1 text-xs text-gray-500">
                Add some options to get started.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex justify-between gap-3 text-sm"
              >
                <div>
                  <p className="font-medium text-gray-800">
                    {item.name}
                  </p>

                  <p className="text-xs text-gray-400">
                    {item.groupName} · {item.quantity} ×{" "}
                    {formatMoney(item.price)}
                  </p>
                </div>

                <span className="font-semibold">
                  {formatMoney(item.price * item.quantity)}
                </span>
              </div>
            ))
          )}

          <div className="flex justify-between border-t border-gray-100 pt-3 text-sm">
            <span className="font-semibold text-gray-600">
              Current configuration
            </span>

            <span className="font-bold">
              {configPriceLoading
                ? "Calculating..."
                : formatMoney(pricedSubtotal ?? subtotal)}
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm font-semibold text-gray-700">
            Meals (1–3)
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease meal quantity"
              disabled={!onLineQuantityChange || lineQuantity <= 1}
              onClick={() => onLineQuantityChange?.(lineQuantity - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 font-bold disabled:opacity-40"
            >
              −
            </button>
            <span className="w-4 text-center text-sm font-bold">
              {lineQuantity}
            </span>
            <button
              type="button"
              aria-label="Increase meal quantity"
              disabled={!onLineQuantityChange || lineQuantity >= 3}
              onClick={() => onLineQuantityChange?.(lineQuantity + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 font-bold disabled:opacity-40"
            >
              +
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onSaveToCart()}
          disabled={!canSaveToCart || isMutating}
          className="mt-5 w-full rounded-xl bg-brand px-5 py-3.5 font-bold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-gray-300"
        >
          {isMutating
            ? "Updating cart..."
            : isEditing
              ? "Save changes"
              : "Add breakfast to cart"}
        </button>

        {isEditing && (
          <button
            type="button"
            onClick={onCancelEdit}
            disabled={isMutating}
            className="mt-2 w-full rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel editing
          </button>
        )}
      </section>

      <div className="border-t border-dashed border-gray-200" />

      <section>
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-gray-800">
            Reserved cart
          </h3>

          <span className="rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand">
            {reservedQuantity} meals
          </span>
        </div>

        {reservedItems.length === 0 ? (
          <p className="mt-4 rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-500">
            No reserved meals yet. Add your breakfast above.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {reservedItems.map((item) => {
              const selectedOptions = getSelectedOptions(
                item,
                menu,
              );

              const isExpired =
                item.status === "expired" ||
                (serverNow !== undefined &&
                  new Date(item.expiresAt).getTime() <= serverNow);

              const remainingMs =
                serverNow === undefined
                  ? null
                  : new Date(item.expiresAt).getTime() - serverNow;

              const countdown =
                remainingMs === null
                  ? null
                  : remainingMs <= 0
                    ? "0:00"
                    : `${Math.floor(remainingMs / 60000)}:${String(
                        Math.floor((remainingMs % 60000) / 1000),
                      ).padStart(2, "0")}`;

              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-gray-200 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-gray-800">
                      Breakfast
                    </p>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        isExpired
                          ? "bg-gray-100 text-gray-500"
                          : "bg-green-50 text-green-700"
                      }`}
                    >
                      {isExpired ? "Expired" : "Reserved"}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-gray-500">
                    {item.quantity} meal
                    {item.quantity > 1 ? "s" : ""}
                  </p>

                  <div className="mt-3 space-y-1">
                    {selectedOptions.map((option) => (
                      <p
                        key={option}
                        className="text-xs text-gray-600"
                      >
                        {option}
                      </p>
                    ))}
                  </div>

                  <p className="mt-3 text-xs text-gray-400">
                    {countdown
                      ? `Reserved for ${countdown} (server time)`
                      : `Reservation expires at ${new Date(item.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                  </p>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      disabled={isMutating || isExpired}
                      onClick={() => onEditCartItem(item)}
                      aria-label={`Edit reservation ${item.id}`}
                      className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() =>
                        void onRemoveCartItem(item.id)
                      }
                      aria-label={`Remove reservation ${item.id}`}
                      className="flex-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="border-t border-dashed border-gray-200" />

      <section>
        <h3 className="text-sm font-bold text-gray-800">
          Reserved cart price
        </h3>

        {priceLoading ? (
          <div
            className="rounded-xl bg-brand-light px-4 py-5 text-center"
            role="status"
          >
            <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />

            <p className="mt-2 text-sm font-medium text-brand">
              Calculating your price...
            </p>
          </div>
        ) : priceError ? (
          <div
            className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4"
            role="alert"
          >
            <p className="text-sm font-semibold text-red-700">
              Price preview unavailable
            </p>

            <p className="mt-1 text-xs text-red-600">
              {priceError}
            </p>

            <button
              type="button"
              onClick={onRetryPrice}
              className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700"
            >
              Retry price calculation
            </button>
          </div>
        ) : breakdown ? (
          <div className="mt-4 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Base price</span>
              <span className="font-medium">
                {formatMoney(breakdown.basePrice)}
              </span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-gray-600">
                Selected options
              </span>
              <span className="font-medium">
                {formatMoney(breakdown.optionsTotal)}
              </span>
            </div>

            {breakdown.extraDiscount > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-green-700">
                  Extra discount (P2)
                </span>
                <span className="font-semibold text-green-700">
                  -{formatMoney(breakdown.extraDiscount)}
                </span>
              </div>
            )}

            {breakdown.conditionalDiscount > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-green-700">
                  Conditional discount (P1)
                </span>
                <span className="font-semibold text-green-700">
                  -{formatMoney(breakdown.conditionalDiscount)}
                </span>
              </div>
            )}

            <div className="flex justify-between border-t border-gray-100 pt-3 text-sm">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-semibold">
                {formatMoney(breakdown.subtotal)}
              </span>
            </div>

            {breakdown.promoDiscount > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-green-700">
                  Promo ({breakdown.appliedPromo})
                </span>
                <span className="font-semibold text-green-700">
                  -{formatMoney(breakdown.promoDiscount)}
                </span>
              </div>
            )}

            {breakdown.couponCodeEntered && !breakdown.couponApplied && (
              <p className="text-xs text-orange-700">
                Coupon {breakdown.couponCodeEntered} was entered but not applied.
                {breakdown.couponRejectReason
                  ? ` ${breakdown.couponRejectReason}`
                  : ""}
              </p>
            )}

            <div className="flex justify-between text-sm">
              <span className="text-gray-600">VAT (5%)</span>
              <span className="font-medium">
                {formatMoney(breakdown.vat)}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-dashed border-gray-200 pt-4">
              <span className="font-bold text-gray-800">
                Payable amount
              </span>
              <span className="text-xl font-extrabold text-brand">
                {formatMoney(breakdown.payable)}
              </span>
            </div>
          </div>
        ) : (
          <p className="mt-3 rounded-xl bg-gray-50 px-4 py-4 text-center text-sm text-gray-500">
            Add breakfast to your reserved cart to see the
            server-calculated price.
          </p>
        )}
      </section>

      <div className="border-t border-dashed border-gray-200" />

      <section>
        <h3 className="font-bold text-gray-800">Coupon</h3>
        <input
          value={couponCode}
          onChange={(event) => onCouponCodeChange?.(event.target.value)}
          placeholder="MORNING15"
          aria-label="Coupon code"
          className="mt-3 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm"
        />
        <p className="mt-2 text-xs text-gray-400">
          MORNING15 is 15% off, capped at 150 BDT, only before 11:00 Asia/Dhaka.
          The cart discount is chosen when you pay, using server time.
        </p>
      </section>

      <section>
        <h3 className="font-bold text-gray-800">
          Payment method
        </h3>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {(
            [
              ["card", "Card"],
              ["bkash", "bKash"],
              ["cash", "Cash"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={paymentMethod === value}
              onClick={() => setPaymentMethod(value)}
              disabled={isCheckingOut}
              className={`rounded-xl border px-2 py-3 text-sm font-semibold transition disabled:opacity-50 ${
                paymentMethod === value
                  ? "border-brand bg-brand-light text-brand"
                  : "border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <p className="mt-2 text-xs text-gray-400">
          Demo checkout only. No real payment will be processed.
        </p>
      </section>

      {checkoutError && (
        <div
          className="rounded-xl border border-red-200 bg-red-50 p-4"
          role="alert"
        >
          <p className="text-sm font-semibold text-red-700">
            Checkout failed
          </p>
          <p className="mt-1 text-xs text-red-600">
            {checkoutError}
          </p>
        </div>
      )}

      {order && (
        <div
          className="rounded-xl border border-green-200 bg-green-50 p-4"
          role="status"
        >
          <p className="font-bold text-green-800">
            Order placed successfully!
          </p>
          <p className="mt-2 text-xs text-green-700">
            Order ID: {order.id}
          </p>
          <p className="mt-1 text-sm font-semibold text-green-800">
            Total: {formatMoney(order.total)}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => void onCheckout(paymentMethod)}
        disabled={!canCheckout}
        className="w-full rounded-xl bg-brand px-5 py-3.5 font-bold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-gray-300"
      >
        {isCheckingOut
          ? "Processing order..."
          : "Place order →"}
      </button>

      <p className="text-center text-xs leading-5 text-gray-400">
        {orderCount} completed order{orderCount === 1 ? "" : "s"}.
        Your ingredients are reserved for a limited time.
      </p>
    </aside>
  );
};

export default CartSummary;
