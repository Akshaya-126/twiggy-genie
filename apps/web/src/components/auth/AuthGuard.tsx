"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/components/providers/AuthProvider";

export function AuthGuard({
  children
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { ready, token } = useAuth();

  useEffect(() => {
    if (ready && !token) {
      router.replace("/login");
    }
  }, [ready, router, token]);

  if (!ready) {
    return (
      <div className="page-loading">
        <div className="loader" />
      </div>
    );
  }

  if (!token) return null;

  return children;
}
