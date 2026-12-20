"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useSchedulerStore } from "@/store/useSchedulerStore";

export function ToastViewport() {
  const toasts = useSchedulerStore((s) => s.toasts);
  const dismissToast = useSchedulerStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const styles =
          toast.variant === "error"
            ? "border-rose-300 bg-rose-50 text-rose-950"
            : toast.variant === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-slate-300 bg-white text-slate-900";

        const Icon =
          toast.variant === "error"
            ? AlertTriangle
            : toast.variant === "success"
              ? CheckCircle2
              : Info;

        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${styles}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs opacity-85">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-1 opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
