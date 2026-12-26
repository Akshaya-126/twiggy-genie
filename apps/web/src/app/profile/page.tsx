import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { ProfileClient } from "@/components/profile/ProfileClient";

export default function ProfilePage() {
  return (
    <AuthGuard>
      <AppShell>
        <ProfileClient />
      </AppShell>
    </AuthGuard>
  );
}
