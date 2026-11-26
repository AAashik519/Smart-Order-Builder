
import { useCallback, useEffect, useMemo, useState } from "react";

import MainLayout from "../components/layout/MainLayout";
import BreakfastHero from "../components/home/BreakfastHero";
import MenuSection from "../components/menu/MenuSection";
import CartSummary from "../components/cart/CartSummary";
 

import { useMenu } from "../hooks/useMenu";
import { useMenuConfig } from "../hooks/useMenuConfig";
import { useValidation } from "../hooks/useValidation";
import { usePricePreview } from "../hooks/usePricePreview";
import { useCart } from "../hooks/useCart";
import { useCheckout } from "../hooks/useCheckout";
import { useOrders } from "../hooks/useOrders";

import type { CartItem } from "../types/cart.types.ts";
import type { PaymentMethod } from "../types/order.types.ts";
import type { PricingCartItem } from "../utils/pricing/pricing.types";
import { CART_LINE_MAX, CART_LINE_MIN } from "../utils/cart/line-quantity";
import AIAssistant from "../components/ai/AIAssistant.tsx";

const DRAFT_KEY = "smart-order-builder:draft";
 

const HomePage = () => {
  const {
    menu,
    rules,
    ingredients,
    loading,
    error,
  } = useMenu();

  const cart = useCart();
  const orders = useOrders();

  const [editingItemId, setEditingItemId] = useState<
    string | null
  >(null);
  const [lineQuantity, setLineQuantity] = useState(CART_LINE_MIN);
  const [couponCode, setCouponCode] = useState("");
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const [serverNow, setServerNow] = useState(0);
  const [draftReady, setDraftReady] = useState(false);

  const handleCheckoutSuccess = useCallback((): void => {
    void cart.loadCart();
    void orders.refresh();
  }, [cart.loadCart, orders.refresh]);

  const handleCartConflict = useCallback((): void => {
    void cart.loadCart();
  }, [cart.loadCart]);

  const checkout = useCheckout({
    onSuccess: handleCheckoutSuccess,
    onCartConflict: handleCartConflict,
  });

  const editingItem = useMemo(
    () =>
      cart.items.find(
        (item) => item.id === editingItemId,
      ) ?? null,
    [cart.items, editingItemId],
  );

  const hasActiveReservations = useMemo(
    () =>
      cart.items.some((item) => item.status === "active"),
    [cart.items],
  );

  const availableIngredients = cart.isLoading
    ? ingredients
    : cart.ingredients;

  const {
    config,
    updateQuantity,
    setConfiguration,
    resetConfiguration,
    selectedItems,
    subtotal,
    stockError,
    stockCheck,
    optionAvailability,
  } = useMenuConfig(
    menu,
    availableIngredients,
    lineQuantity,
    editingItem?.allocation,
  );

  const { violations, isValid } = useValidation({
    config,
    groups: menu?.groups ?? [],
    rules,
  });

  const shouldShowValidation =
    !hasActiveReservations ||
    selectedItems.length > 0 ||
    editingItemId !== null;

  const pricingCart = useMemo<PricingCartItem[]>(
    () =>
      cart.items
        .filter((item) => item.status === "active")
        .map((item) => ({
          id: item.id,
          config: item.config,
          quantity: item.quantity,
        })),
    [cart.items],
  );

  const draftCart = useMemo<PricingCartItem[]>(() => {
    if (selectedItems.length === 0) return [];

    return [
      {
        id: editingItemId ?? "draft",
        config,
        quantity: lineQuantity,
      },
    ];
  }, [config, editingItemId, lineQuantity, selectedItems.length]);

  const {
    pricePreview,
    loading: priceLoading,
    error: priceError,
    retry: retryPrice,
  } = usePricePreview(pricingCart, couponCode);

  const {
    pricePreview: draftPreview,
    loading: draftPriceLoading,
    error: draftPriceError,
    retry: retryDraftPrice,
  } = usePricePreview(draftCart, couponCode);

  const handleEditCartItem = useCallback(
    (item: CartItem): void => {
      if (item.status === "expired") {
        return;
      }

      setEditingItemId(item.id);
      setLineQuantity(item.quantity);
      setConfiguration(item.config);
      cart.clearError();
      checkout.resetCheckout();

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    },
    [
      setConfiguration,
      cart.clearError,
      checkout.resetCheckout,
    ],
  );

  const handleCancelEdit = useCallback((): void => {
    setEditingItemId(null);
    resetConfiguration();
    cart.clearError();
  }, [resetConfiguration, cart.clearError]);

  const handleSaveToCart = useCallback(
    async (): Promise<void> => {
      if (
        !isValid ||
        !stockCheck.isAvailable ||
        selectedItems.length === 0 ||
        cart.isMutating ||
        cart.isLoading
      ) {
        return;
      }

      const savedItem = editingItemId
        ? await cart.updateCartItem(
            editingItemId,
            config,
            lineQuantity,
          )
        : await cart.addToCart(config, lineQuantity);

      if (!savedItem) {
        return;
      }

      checkout.resetCheckout();
      setEditingItemId(null);
      setLineQuantity(CART_LINE_MIN);
      setEditNotice(null);
      resetConfiguration();
    },
    [
      isValid,
      stockCheck.isAvailable,
      selectedItems.length,
      cart.isMutating,
      cart.isLoading,
      cart.updateCartItem,
      cart.addToCart,
      editingItemId,
      config,
      lineQuantity,
      resetConfiguration,
      checkout.resetCheckout,
    ],
  );

  const handleRemoveCartItem = useCallback(
    async (itemId: string): Promise<void> => {
      const removed = await cart.removeCartItem(itemId);

      if (!removed) {
        return;
      }

      checkout.resetCheckout();

      if (editingItemId === itemId) {
        setEditingItemId(null);
        resetConfiguration();
      }
    },
    [
      cart.removeCartItem,
      editingItemId,
      resetConfiguration,
      checkout.resetCheckout,
    ],
  );

  const handleCheckout = useCallback(
    async (paymentMethod: PaymentMethod): Promise<void> => {
      await checkout.checkout(
        paymentMethod,
        couponCode,
        cart.cartVersion,
      );
    },
    [checkout.checkout, couponCode, cart.cartVersion],
  );

  useEffect(() => {
    if (!menu || draftReady) return;

    try {
      const raw = localStorage.getItem(DRAFT_KEY);

      if (raw) {
        const parsed = JSON.parse(raw) as {
          config?: Record<string, Record<string, number>>;
          lineQuantity?: number;
          couponCode?: string;
        };

        if (parsed.config && typeof parsed.config === "object") {
          setConfiguration(parsed.config);
        }

        if (typeof parsed.lineQuantity === "number") {
          setLineQuantity(
            Math.min(
              CART_LINE_MAX,
              Math.max(CART_LINE_MIN, Math.trunc(parsed.lineQuantity)),
            ),
          );
        }

        if (typeof parsed.couponCode === "string") {
          setCouponCode(parsed.couponCode);
        }
      }
    } catch {
      // A broken draft should not block the menu.
    }

    setDraftReady(true);
  }, [menu, draftReady, setConfiguration]);

  useEffect(() => {
    if (!draftReady) return;

    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ config, lineQuantity, couponCode }),
    );
  }, [draftReady, config, lineQuantity, couponCode]);

  useEffect(() => {
    setServerNow(cart.getServerNow());

    const timer = window.setInterval(() => {
      setServerNow(cart.getServerNow());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [cart.getServerNow, cart.clockOffset]);

  useEffect(() => {
    if (serverNow === 0) return;

    const due = cart.items.some(
      (item) =>
        item.status === "active" &&
        new Date(item.expiresAt).getTime() <= serverNow,
    );

    if (!due) return;

    void cart.loadCart();
  }, [cart.items, cart.loadCart, serverNow]);

  useEffect(() => {
    if (!editingItemId) return;

    const current = cart.items.find((item) => item.id === editingItemId);

    if (current?.status !== "expired") return;

    setEditNotice(
      "This reservation expired while you were editing. Those unsaved changes were not saved. The item is now read-only and can only be removed.",
    );
    setEditingItemId(null);
  }, [cart.items, editingItemId]);

  if (loading || cart.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-light">
        <p className="font-semibold text-brand">
          Preparing your menu...
        </p>
      </div>
    );
  }

  if (error || !menu) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-red-600">
          {error ?? "Menu not found."}
        </p>
      </div>
    );
  }

  return (
    <MainLayout>
      <BreakfastHero />

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section id="menu" className="min-w-0">
          <div className="mb-7">
            <p className="text-sm font-semibold text-brand">
              CUSTOMIZE YOUR MEAL
            </p>

            <h2 className="mt-2 text-2xl font-extrabold md:text-3xl">
              Choose your ingredients
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Select options from each category to build your
              breakfast.
            </p>
          </div>

          <div className="space-y-10">
            {menu.groups.map((group, index) => (
              <MenuSection
                key={group.id}
                group={group}
                index={index}
                quantities={config[group.id] ?? {}}
                optionAvailability={optionAvailability}
                onQuantityChange={(optionId, quantity) =>
                  updateQuantity(
                    group.id,
                    optionId,
                    quantity,
                  )
                }
              />
            ))}
          </div>
        </section>

        <aside className="space-y-4">
          {cart.error && (
            <div
              className="rounded-xl border border-red-200 bg-red-50 p-4"
              role="alert"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-red-700">
                  {cart.error}
                </p>

                <button
                  type="button"
                  onClick={cart.clearError}
                  className="text-xs font-bold text-red-700"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {shouldShowValidation && stockError && (
            <div
              className="rounded-xl border border-orange-200 bg-orange-50 p-4"
              role="alert"
            >
              <h3 className="font-semibold text-orange-800">
                Insufficient ingredient stock
              </h3>

              <p className="mt-2 text-sm text-orange-700">
                {stockError}
              </p>
            </div>
          )}

          {shouldShowValidation && violations.length > 0 && (
            <div
              className="rounded-xl border border-red-200 bg-red-50 p-4"
              role="alert"
            >
              <h3 className="font-semibold text-red-700">
                Please review your selections
              </h3>

              <ul className="mt-3 space-y-2">
                {violations.map((violation, index) => (
                  <li
                    key={`${violation.ruleId}-${index}`}
                    className="text-sm text-red-600"
                  >
                    {violation.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {editNotice && (
            <div
              className="rounded-xl border border-orange-200 bg-orange-50 p-4"
              role="alert"
            >
              <p className="text-sm text-orange-800">{editNotice}</p>
            </div>
          )}

          {draftPriceError && selectedItems.length > 0 && (
            <div
              className="rounded-xl border border-red-200 bg-red-50 p-4"
              role="alert"
            >
              <p className="text-sm text-red-700">{draftPriceError}</p>
              <button
                type="button"
                onClick={retryDraftPrice}
                className="mt-2 text-xs font-bold text-red-700 underline"
              >
                Retry price
              </button>
            </div>
          )}

          <CartSummary
            items={selectedItems}
            basePrice={menu.basePrice}
            subtotal={subtotal}
            pricedSubtotal={
              draftPriceLoading ? null : draftPreview?.breakdown.subtotal
            }
            configPriceLoading={draftPriceLoading}
            pricePreview={priceLoading ? null : pricePreview}
            priceLoading={priceLoading}
            priceError={priceError}
            onRetryPrice={retryPrice}
            reservedItems={cart.items}
            menu={menu}
            isMutating={cart.isMutating}
            isEditing={editingItemId !== null}
            canSaveToCart={
              isValid &&
              stockCheck.isAvailable &&
              selectedItems.length > 0
            }
            onSaveToCart={handleSaveToCart}
            onCancelEdit={handleCancelEdit}
            onEditCartItem={handleEditCartItem}
            onRemoveCartItem={handleRemoveCartItem}
            onCheckout={handleCheckout}
            isCheckingOut={checkout.isCheckingOut}
            checkoutError={checkout.error}
            order={checkout.order}
            orderCount={orders.total}
            lineQuantity={lineQuantity}
            onLineQuantityChange={setLineQuantity}
            couponCode={couponCode}
            onCouponCodeChange={setCouponCode}
            serverNow={serverNow}
          />

          {shouldShowValidation && !isValid && (
            <p className="text-sm text-red-600">
              Your configuration has validation issues.
            </p>
          )}

          {shouldShowValidation && !stockCheck.isAvailable && (
            <p className="text-sm text-orange-700">
              Your current selection exceeds available stock.
            </p>
          )}
        </aside>
      </div>

      {/* <OrderHistory
        orders={orders.orders}
        total={orders.total}
        isLoading={orders.isLoading}
        error={orders.error}
        menu={menu}
        onRefresh={orders.refresh}
      /> */} 
      <AIAssistant orders={orders.orders} />
    </MainLayout>
  );
};

export default HomePage;
