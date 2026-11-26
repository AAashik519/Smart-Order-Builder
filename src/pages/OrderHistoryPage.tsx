
import MainLayout from "../components/layout/MainLayout";
import OrderHistory from "../components/orders/OrderHistory";

import { useMenu } from "../hooks/useMenu";
import { useOrders } from "../hooks/useOrders";

const OrderHistoryPage = () => {
  const {
    menu,
    loading: menuLoading,
    error: menuError,
  } = useMenu();

  const orders = useOrders();

  if (menuLoading || !menu) {
    return (
      <MainLayout>
        <div className="flex min-h-[400px] items-center justify-center">
          <p className="text-sm font-semibold text-brand">
            Loading order history...
          </p>
        </div>
      </MainLayout>
    );
  }

  if (menuError) {
    return (
      <MainLayout>
        <div
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          role="alert"
        >
          {menuError}
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="mb-8">
        <p className="text-sm font-semibold tracking-wide text-brand">
          YOUR ACTIVITY
        </p>

        <h1 className="mt-2 text-3xl font-extrabold text-gray-900">
          My Orders
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Track and review all your previous orders in one place.
        </p>
      </div>

      <OrderHistory
        orders={orders.orders}
        total={orders.total}
        isLoading={orders.isLoading}
        error={orders.error}
        menu={menu}
        onRefresh={orders.refresh}
      />
    </MainLayout>
  );
};

export default OrderHistoryPage;
