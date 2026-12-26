"use client";

import { useRouter } from "next/navigation";

import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";

export function SettingsClient() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  return (
    <main className="content-page settings-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Account</span>
          <h1>Settings</h1>
          <p>
            Manage account access and session information.
          </p>
        </div>
      </header>

      <section className="settings-card">
        <div className="settings-avatar">
          {(user?.email?.[0] ?? "G").toUpperCase()}
        </div>
        <div>
          <h2>Account information</h2>
          <p>{user?.email ?? "Twiggy member"}</p>
          <span>
            Your bearer token is stored locally and used
            only for authenticated API requests.
          </span>
        </div>
      </section>

      <button
        className="button button-danger"
        onClick={handleLogout}
      >
        <Icon name="logout" size={18} />
        Log out
      </button>
    </main>
  );
}
