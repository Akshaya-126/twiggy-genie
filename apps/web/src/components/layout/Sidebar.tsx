"use client";

import Link from "next/link";
import {
  usePathname,
  useRouter
} from "next/navigation";

import { Logo } from "@/components/ui/Logo";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";

const navigation = [
  { href: "/dashboard", label: "Genie chat", icon: "spark" as const },
  { href: "/discover", label: "Discover", icon: "compass" as const },
  { href: "/conversations", label: "Conversations", icon: "chat" as const },
  { href: "/orders", label: "My orders", icon: "orders" as const },
  { href: "/profile", label: "Food profile", icon: "profile" as const },
  { href: "/settings", label: "Settings", icon: "settings" as const }
];

export function Sidebar({
  open,
  onClose
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  return (
    <>
      {open && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}
      <aside
        className={`sidebar ${open ? "sidebar-open" : ""}`}
      >
        <div className="sidebar-top">
          <Logo />
          <button
            className="icon-button sidebar-close"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <Icon name="close" />
          </button>
        </div>

        <Link
          href="/dashboard"
          className="new-chat"
          onClick={onClose}
        >
          <Icon name="plus" size={18} />
          New conversation
        </Link>

        <nav className="sidebar-nav">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={
                pathname === item.href
                  ? "nav-link nav-link-active"
                  : "nav-link"
              }
              onClick={onClose}
            >
              <Icon name={item.icon} size={19} />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-account">
          <div className="avatar">
            {(user?.email?.[0] ?? "G").toUpperCase()}
          </div>
          <div>
            <strong>My account</strong>
            <span>{user?.email ?? "Twiggy member"}</span>
          </div>
          <button
            className="icon-button"
            onClick={handleLogout}
            aria-label="Log out"
          >
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>
    </>
  );
}
