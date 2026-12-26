"use client";

import { useState } from "react";

import { Sidebar } from "./Sidebar";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";

export function AppShell({
  children
}: {
  children: React.ReactNode;
}) {
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar
        open={navOpen}
        onClose={() => setNavOpen(false)}
      />
      <div className="app-main">
        <header className="mobile-header">
          <button
            className="icon-button"
            onClick={() => setNavOpen(true)}
            aria-label="Open navigation"
          >
            <Icon name="menu" />
          </button>
          <Logo compact />
          <span />
        </header>
        {children}
      </div>
    </div>
  );
}
