"use client";
import { useCallback, useEffect, useState } from "react";
import { useArena } from "../ArenaProvider";

export interface Person {
  id: string; displayName: string; username?: string; avatarUrl?: string; verified?: boolean; private?: boolean;
  sports?: string; position?: string; achievements?: string; bio?: string; registrations?: number;
}
export function upload(file: File, fields: object = {}) {
  const form = new FormData();
  form.append("file", file);
  form.append("post", JSON.stringify(fields));
  return form;
}
export async function write<T = { ok: boolean }>(path: string, body: object, method = "POST"): Promise<T> {
  const form = body instanceof FormData;
  const response = await fetch(path, { method, body: form ? body : JSON.stringify(body),
    headers: form ? undefined : { "Content-Type": "application/json" } });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}
export function useAction() {
  const { locale, showToast, t } = useArena();
  const [busy, setBusy] = useState(false);
  const ta = locale === "ta";
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); }
    catch (e) {
      const code = e instanceof Error ? e.message : "";
      const title = code === "401" ? t("common.signInRequired") :
        code === "429" ? (ta ? "சிறிது நேரம் கழித்து முயலவும்." : "Please wait a minute and try again.") :
        code === "403" ? (ta ? "அனுமதி இல்லை." : "This action isn’t allowed.") :
        code === "413" ? t("social.mediaHint") : t("common.tryAgain");
      showToast({ title, variant: "error" });
    } finally { setBusy(false); }
  }
  return { busy, run, ta, locale, t };
}
export function useResource<T>(url: string, delay = 0) {
  const [state, setState] = useState<{ url: string; version: number; data?: T; error?: boolean }>();
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(v => v + 1), []);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(url, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18000)]) });
        if (!response.ok) throw Error();
        const data: T = await response.json();
        if (!controller.signal.aborted) setState({ url, version, data });
      } catch { if (!controller.signal.aborted) setState({ url, version, error: true }); }
    }, delay);
    window.addEventListener("online", refresh);
    window.addEventListener("arena-refresh", refresh);
    return () => {
      clearTimeout(timer);
      controller.abort();
      window.removeEventListener("online", refresh);
      window.removeEventListener("arena-refresh", refresh);
    };
  }, [url, version, delay, refresh]);
  return { data: state?.url === url ? state.data : undefined, error: state?.url === url && state.error,
    loading: !!url && (state?.url !== url || state.version !== version), refresh };
}
