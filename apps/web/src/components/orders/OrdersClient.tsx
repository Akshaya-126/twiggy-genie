"use client";

import {
  useCallback,
  useEffect,
  useState
} from "react";

import { Icon } from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { api } from "@/services/api";
import type { Order } from "@/types/api";

const statuses = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED"
];

export function OrdersClient() {
  const { token } = useAuth();
  const notify = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelId, setCancelId] =
    useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;

    setLoading(true);

    try {
      setOrders(await api.listOrders(token));
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to load orders",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [notify, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const cancel = async () => {
    if (!token || !cancelId) return;

    try {
      await api.cancelOrder(token, cancelId);
      setCancelId(null);
      await load();
      notify("Order cancelled successfully.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to cancel order",
        "error"
      );
    }
  };

  return (
    <main className="content-page orders-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Order history</span>
          <h1>Your orders</h1>
          <p>
            Track current orders and review completed ones.
          </p>
        </div>
      </header>

      {loading ? (
        <div className="order-skeleton">
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      ) : orders.length === 0 ? (
        <div className="empty-state">
          <Icon name="orders" size={26} />
          <h2>No orders yet</h2>
          <p>
            Ask Genie to find something delicious and
            place your first order.
          </p>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((order) => {
            const statusIndex =
              statuses.indexOf(order.status);

            return (
              <article
                key={order.id}
                className="order-card"
              >
                <header>
                  <div>
                    <span className="eyebrow">
                      Order {order.id.slice(0, 8)}
                    </span>
                    <h2>
                      {order.items[0]?.dishName ??
                        "Twiggy order"}
                    </h2>
                    <p>
                      {new Date(
                        order.createdAt
                      ).toLocaleDateString()}
                    </p>
                  </div>
                  <strong>
                    ₹{Number(order.total).toFixed(2)}
                  </strong>
                </header>

                <div className="order-progress">
                  {statuses.map((status, index) => (
                    <span
                      key={status}
                      className={
                        order.status === "CANCELLED"
                          ? "progress-step progress-muted"
                          : index <= statusIndex
                            ? "progress-step progress-active"
                            : "progress-step"
                      }
                    >
                      <i />
                      {status
                        .toLowerCase()
                        .replaceAll("_", " ")}
                    </span>
                  ))}
                </div>

                {order.status === "CANCELLED" && (
                  <p className="cancelled-note">
                    This order was cancelled.
                  </p>
                )}

                <div className="order-items">
                  {order.items.map((item) => (
                    <span key={item.id}>
                      {item.dishName} × {item.quantity}
                    </span>
                  ))}
                </div>

                {["PLACED", "ACCEPTED"].includes(
                  order.status
                ) && (
                  <button
                    className="button button-secondary"
                    onClick={() =>
                      setCancelId(order.id)
                    }
                  >
                    Cancel order
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={cancelId !== null}
        title="Cancel this order?"
        description="Cancellation is only allowed while the backend reports that the order is eligible."
        confirmLabel="Cancel order"
        onConfirm={() => void cancel()}
        onCancel={() => setCancelId(null)}
      />
    </main>
  );
}
