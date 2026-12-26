import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default function SettingsPage() {
  return (
    <AuthGuard>
      <AppShell>
        <SettingsClient />
      </AppShell>
    </AuthGuard>
  );
}
