import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { DiscoverClient } from "@/components/discover/DiscoverClient";

export default function DiscoverPage() {
  return (
    <AuthGuard>
      <AppShell>
        <DiscoverClient />
      </AppShell>
    </AuthGuard>
  );
}
