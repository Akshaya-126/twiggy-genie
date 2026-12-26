import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { ConversationsClient } from "@/components/conversations/ConversationsClient";

export default function ConversationsPage() {
  return (
    <AuthGuard>
      <AppShell>
        <ConversationsClient />
      </AppShell>
    </AuthGuard>
  );
}
