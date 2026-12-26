"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

const ToastContext = createContext<(message: string, type?: ToastType) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const toast = useCallback((message: string, type: ToastType = "info") => {
    const id = ++idRef.current;
    setToasts((t) => [...t.slice(-3), { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  // The data store (which sits above this provider) surfaces
  // server save failures through this event.
  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<{ message: string; type?: ToastType }>).detail;
      if (detail?.message) toast(detail.message, detail.type ?? "error");
    };
    window.addEventListener("chaneelswap:toast", onToast);
    return () => window.removeEventListener("chaneelswap:toast", onToast);
  }, [toast]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(92vw,360px)] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast-enter pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
              t.type === "error"
                ? "border-red-200 bg-red-600 text-white"
                : t.type === "success"
                  ? "border-green-200 bg-green-600 text-white"
                  : "border-app-border bg-app-surface text-app-text"
            }`}
            role="status"
          >
            <span aria-hidden>
              {t.type === "error" ? "⛔" : t.type === "success" ? "✓" : "ℹ️"}
            </span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
