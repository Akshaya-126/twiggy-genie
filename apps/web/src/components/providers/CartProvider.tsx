"use client";

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

import { useAuth } from "./AuthProvider";
import { api } from "@/services/api";
import type { Cart } from "@/types/api";

type CartContextValue = {
  cart: Cart | null;
  loading: boolean;
  refresh: () => Promise<void>;
  add: (dishId: string, quantity?: number) => Promise<void>;
  update: (dishId: string, quantity: number) => Promise<void>;
  remove: (dishId: string) => Promise<void>;
};

const CartContext = createContext<
  CartContextValue | undefined
>(undefined);

export function CartProvider({
  children
}: {
  children: React.ReactNode;
}) {
  const { token, ready } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!token) {
      setCart(null);
      return;
    }

    setLoading(true);

    try {
      setCart(await api.getCart(token));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!ready) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [ready, refresh]);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      loading,
      refresh,
      async add(dishId, quantity = 1) {
        if (!token) return;
        await api.addToCart(
          token,
          dishId,
          quantity
        );
        await refresh();
      },
      async update(dishId, quantity) {
        if (!token) return;
        await api.updateCartItem(
          token,
          dishId,
          quantity
        );
        await refresh();
      },
      async remove(dishId) {
        if (!token) return;
        await api.removeCartItem(token, dishId);
        await refresh();
      }
    }),
    [cart, loading, refresh, token]
  );

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      "useCart must be used inside CartProvider"
    );
  }

  return context;
}
