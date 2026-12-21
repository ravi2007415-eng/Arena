"use client";

import { Bell } from "lucide-react";
import { useArena } from "../ArenaProvider";

export function NotificationsClient() {
  const { locale } = useArena();
  const ta = locale === "ta";
  return (
    <section className="px-4 py-8 sm:px-0" aria-labelledby="notifications-title">
      <h1 id="notifications-title" className="text-xl font-semibold">{ta ? "அறிவிப்புகள்" : "Notifications"}</h1>
      <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
        <Bell className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
        <h2 className="mt-4 text-base font-semibold">{ta ? "புதிய அறிவிப்புகள் இல்லை" : "No notifications yet"}</h2>
      </div>
    </section>
  );
}
