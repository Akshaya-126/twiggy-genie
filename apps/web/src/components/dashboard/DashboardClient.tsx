"use client";

import { useState } from "react";

import { ChatPanel } from "@/components/chat/ChatPanel";
import { CartPanel } from "@/components/cart/CartPanel";

export function DashboardClient() {
  const [cartOpen, setCartOpen] = useState(false);

  return (
    <div className="workspace">
      <ChatPanel
        onOpenCart={() => setCartOpen(true)}
      />
      <CartPanel
        open={cartOpen}
        onClose={() => setCartOpen(false)}
      />
    </div>
  );
}
