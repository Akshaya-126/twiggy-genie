"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState
} from "react";

type Toast = {
  id: number;
  message: string;
  tone: "success" | "error";
};

const ToastContext = createContext<
  ((message: string, tone?: "success" | "error") => void) | undefined
>(undefined);

export function ToastProvider({
  children
}: {
  children: React.ReactNode;
}) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = (
    message: string,
    tone: "success" | "error" = "success"
  ) => {
    const id = Date.now();
    setToasts((current) => [
      ...current,
      { id, message, tone }
    ]);

    window.setTimeout(() => {
      setToasts((current) =>
        current.filter((toast) => toast.id !== id)
      );
    }, 3500);
  };

  const value = useMemo(() => notify, []);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast-${toast.tone}`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error(
      "useToast must be used inside ToastProvider"
    );
  }

  return context;
}
