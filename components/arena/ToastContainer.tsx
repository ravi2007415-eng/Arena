"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useEffect } from "react";
import { useArena } from "../ArenaProvider";

export function ToastContainer() {
  const { toasts, dismissToast, t } = useArena();
  const oldest = toasts[0]?.id;
  useEffect(() => {
    if (!oldest) return;
    const timer = setTimeout(() => dismissToast(oldest), 5000);
    return () => clearTimeout(timer);
  }, [oldest, dismissToast]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-16 right-3 z-[90] flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2 lg:top-5 lg:right-5"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === "error"
            ? AlertCircle
            : toast.variant === "info"
            ? Info
            : CheckCircle2;

        return (
          <div
            key={toast.id}
            role="status"
            className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--foreground)] shadow-lg"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  toast.variant === "error"
                    ? "text-danger"
                    : toast.variant === "info"
                    ? "text-sky-400"
                    : "text-[#2FB373]"
                }`}
              />
              <span className="wrap-anywhere">{toast.title}</span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {toast.undoLabel && toast.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onUndo?.();
                    dismissToast(toast.id);
                  }}
                  className="min-h-[36px] rounded-lg px-2 text-xs font-bold text-[#2FB373] hover:bg-[var(--surface-elevated)]"
                >
                  {toast.undoLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label={t("common.close")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
