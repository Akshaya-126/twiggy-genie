import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default function DashboardPage() {
  return (
    <AuthGuard>
      <AppShell>
        <DashboardClient />
      </AppShell>
    </AuthGuard>
  );
}
