"use client";

import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useArena } from "../ArenaProvider";

export function ConfirmModal() {
  const { confirmDialog, closeConfirm, t } = useArena();

  useEffect(() => {
    if (!confirmDialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeConfirm();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDialog, closeConfirm]);

  if (!confirmDialog) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arena-confirm-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--foreground)] shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                confirmDialog.destructive
                  ? "bg-[#C8102E]/20 text-[#C8102E]"
                  : "bg-[#1F5C42]/20 text-[#2FB373]"
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2 id="arena-confirm-title" className="text-base font-bold">
                {confirmDialog.title}
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {confirmDialog.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeConfirm}
            aria-label={t("common.close")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={closeConfirm}
            className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-elevated)]"
          >
            {confirmDialog.cancelLabel ?? t("common.cancel")}
          </button>
          <button
            type="button"
            onClick={() => {
              confirmDialog.onConfirm();
              closeConfirm();
            }}
            className={`inline-flex h-11 min-w-[44px] items-center justify-center rounded-xl px-4 text-sm font-semibold text-[#F4F1EA] ${
              confirmDialog.destructive ? "bg-[#C8102E]" : "bg-[#1F5C42]"
            }`}
          >
            {confirmDialog.confirmLabel ?? t("common.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
