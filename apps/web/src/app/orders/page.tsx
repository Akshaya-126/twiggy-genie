import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { OrdersClient } from "@/components/orders/OrdersClient";

export default function OrdersPage() {
  return (
    <AuthGuard>
      <AppShell>
        <OrdersClient />
      </AppShell>
    </AuthGuard>
  );
}
