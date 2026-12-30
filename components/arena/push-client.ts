"use client";

export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function applicationServerKey(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function readyRegistration() {
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  return registration;
}

async function existingSubscription() {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return null;
  return registration.pushManager.getSubscription();
}

async function postSubscription(subscription: PushSubscription, locale: "en" | "ta") {
  const json = subscription.toJSON();
  const response = await fetch("/api/activity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys, locale }),
  });
  return response.ok;
}

/** Re-attach an already granted browser subscription to the signed-in account. */
export async function bindExistingPush(locale: "en" | "ta") {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  try {
    const subscription = await existingSubscription();
    if (!subscription) return false;
    return await postSubscription(subscription, locale);
  } catch {
    return false;
  }
}

export async function enablePush(locale: "en" | "ta") {
  const activity = await fetch("/api/activity", { cache: "no-store" });
  const payload = (await activity.json().catch(() => null)) as { key?: string | null } | null;
  if (!activity.ok || !payload?.key) {
    throw new Error("Push notifications are not configured on this server yet.");
  }
  const registration = await readyRegistration();
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notifications are blocked in your browser settings."
        : "Notification permission was not granted."
    );
  }
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(payload.key),
    }));
  if (!(await postSubscription(subscription, locale))) {
    await subscription.unsubscribe().catch(() => undefined);
    throw new Error("Could not save the push subscription.");
  }
}

export async function disablePush() {
  const subscription = await existingSubscription();
  if (!subscription) return;
  const response = await fetch("/api/activity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint, remove: true }),
  });
  if (!response.ok || !(await subscription.unsubscribe())) {
    throw new Error("Could not turn off push notifications.");
  }
}

/** Remove the server-side binding for this browser without revoking browser permission. */
export async function removePushFromServer() {
  const subscription = await existingSubscription().catch(() => null);
  if (!subscription) return;
  await fetch("/api/activity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint, remove: true }),
    keepalive: true,
  }).catch(() => undefined);
}

export async function pushIsSubscribed() {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  try {
    return !!(await existingSubscription());
  } catch {
    return false;
  }
}
