"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAuth } from "@/components/providers/AuthProvider";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { api } from "@/services/api";
import type { OrderPreview } from "@/types/api";

type ConfirmationStep =
  | "overBudget"
  | "normal"
  | "highValue"
  | null;

export function CartPanel({
  open,
  onClose
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { token, user } = useAuth();
  const { cart, loading, update, remove, refresh } =
    useCart();
  const notify = useToast();
  const [address, setAddress] = useState(
    user?.profile?.address ?? ""
  );
  const [preview, setPreview] =
    useState<OrderPreview | null>(null);
  const [confirmationStep, setConfirmationStep] =
    useState<ConfirmationStep>(null);
  const [previewing, setPreviewing] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAddress(user?.profile?.address ?? "");
  }, [user]);

  const handlePreview = async () => {
    if (!token || !cart || cart.items.length === 0) {
      notify(
        "Add a dish to your cart before previewing.",
        "error"
      );
      return;
    }

    if (address.trim().length < 5) {
      notify(
        "Enter a delivery address with at least 5 characters.",
        "error"
      );
      return;
    }

    setPreviewing(true);
    setSuccess(false);

    try {
      const result = await api.previewOrder(
        token,
        address.trim()
      );
      setPreview(result);

      if (result.overBudget) {
        setConfirmationStep("overBudget");
      } else {
        setConfirmationStep("normal");
      }
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to preview the order",
        "error"
      );
    } finally {
      setPreviewing(false);
    }
  };

  const place = async (
    confirmHighValue: boolean
  ) => {
    if (!token || !preview) return;

    setPlacing(true);

    try {
      await api.placeOrder(
        token,
        preview.confirmationId,
        confirmHighValue
      );
      setPreview(null);
      setConfirmationStep(null);
      setSuccess(true);
      await refresh();
      notify("Order placed successfully.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to place the order",
        "error"
      );
    } finally {
      setPlacing(false);
    }
  };

  const confirm = () => {
    if (!preview) return;

    if (confirmationStep === "overBudget") {
      setConfirmationStep("normal");
      return;
    }

    if (
      confirmationStep === "normal" &&
      preview.requiresHighValueConfirmation
    ) {
      setConfirmationStep("highValue");
      return;
    }

    if (confirmationStep === "highValue") {
      void place(true);
      return;
    }

    void place(false);
  };

  const confirmDialog =
    confirmationStep === "overBudget"
      ? {
          title: "This order exceeds your budget",
          description:
            `Your saved budget is ₹${preview?.budget.toFixed(2) ?? "0.00"}. The final amount is ₹${preview?.total.toFixed(2) ?? "0.00"}. Confirm that you want to proceed.`,
          confirmLabel: "Proceed over budget"
        }
      : confirmationStep === "highValue"
        ? {
            title: "Additional high-value confirmation",
            description:
              "This order exceeds ₹2,000. Confirm separately that you want to place it.",
            confirmLabel: "Confirm high-value order"
          }
        : {
            title: "Confirm your order",
            description:
              "The preview is verified by the backend. Confirm that you want to place this order.",
            confirmLabel: "Place order"
          };

  return (
    <>
      {open && (
        <button
          className="cart-backdrop"
          onClick={onClose}
          aria-label="Close cart"
        />
      )}
      <aside
        className={`cart-panel ${open ? "cart-panel-open" : ""}`}
      >
        <header className="cart-header">
          <div>
            <span className="eyebrow">Your selection</span>
            <h2>Current cart</h2>
          </div>
          <button
            className="icon-button cart-close"
            onClick={onClose}
            aria-label="Close cart"
          >
            <Icon name="close" />
          </button>
        </header>

        {loading && !cart ? (
          <div className="cart-loading">
            <span className="skeleton" />
            <span className="skeleton" />
          </div>
        ) : !cart || cart.items.length === 0 ? (
          <div className="empty-cart">
            <span className="empty-cart-icon">
              <Icon name="cart" size={26} />
            </span>
            <h3>Your cart is ready when you are</h3>
            <p>
              Ask Genie to find something delicious,
              then add a dish here.
            </p>
          </div>
        ) : (
          <>
            <div className="cart-restaurant">
              <span>
                <Icon name="leaf" size={16} />
              </span>
              <div>
                <strong>{cart.items[0].restaurant}</strong>
                <small>
                  {cart.itemCount} item
                  {cart.itemCount === 1 ? "" : "s"}
                </small>
              </div>
            </div>

            <div className="cart-items">
              {cart.items.map((item) => (
                <div
                  className="cart-item"
                  key={item.dishId}
                >
                  <div className="cart-item-main">
                    <strong>{item.name}</strong>
                    <span>
                      ₹{item.unitPrice.toFixed(2)}
                    </span>
                  </div>
                  <div className="quantity-control">
                    <button
                      onClick={() =>
                        item.quantity > 1
                          ? void update(
                              item.dishId,
                              item.quantity - 1
                            )
                          : void remove(item.dishId)
                      }
                      aria-label="Decrease quantity"
                    >
                      –
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      onClick={() =>
                        void update(
                          item.dishId,
                          item.quantity + 1
                        )
                      }
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-summary">
              <div>
                <span>Subtotal</span>
                <strong>₹{cart.subtotal.toFixed(2)}</strong>
              </div>
              <div>
                <span>Budget</span>
                <strong>₹{cart.budget.toFixed(2)}</strong>
              </div>
              {cart.overBudget && (
                <p className="budget-warning">
                  <Icon name="alert" size={16} />
                  This cart exceeds your saved budget.
                </p>
              )}
              {preview && (
                <>
                  <div>
                    <span>Delivery fee</span>
                    <strong>
                      ₹{preview.deliveryFee.toFixed(2)}
                    </strong>
                  </div>
                  <div className="cart-total">
                    <span>Final amount</span>
                    <strong>
                      ₹{preview.total.toFixed(2)}
                    </strong>
                  </div>
                </>
              )}
            </div>

            <label className="field cart-address">
              <span>Delivery address</span>
              <textarea
                value={address}
                onChange={(event) =>
                  setAddress(event.target.value)
                }
                rows={2}
                placeholder="Enter your delivery address"
              />
            </label>

            <button
              className="button button-primary button-full"
              onClick={() => void handlePreview()}
              disabled={previewing}
            >
              {previewing
                ? "Preparing preview…"
                : preview
                  ? "Refresh preview"
                  : "Preview order"}
            </button>

            {success && (
              <div className="order-success">
                <Icon name="check" />
                <div>
                  <strong>Order placed</strong>
                  <span>
                    The backend confirmed your order.
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </aside>

      <ConfirmDialog
        open={confirmationStep !== null}
        title={confirmDialog.title}
        description={confirmDialog.description}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={confirm}
        onCancel={() => setConfirmationStep(null)}
      />

      {placing && (
        <div className="placing-overlay">
          <span className="loader" />
          <span>Confirming with the backend…</span>
        </div>
      )}
    </>
  );
}
