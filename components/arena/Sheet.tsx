"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={title} aria-modal="true"
    className="arena-sheet mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-[470px] overflow-y-auto overscroll-contain rounded-t-3xl bg-[var(--surface)] text-foreground backdrop:bg-black/60 sm:mb-auto sm:rounded-3xl"
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    {children}
  </dialog>;
}
