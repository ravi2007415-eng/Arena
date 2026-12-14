"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Home, PlusSquare, Search, User } from "lucide-react";
import { useApp } from "./AppProviders";

export function BottomNav() {
  const pathname = usePathname();
  const { savedIds, t } = useApp();

  const items = [
    { href: "/", label: t("navHome"), icon: Home, match: (p: string) => p === "/" },
    {
      href: "/search",
      label: t("navSearch"),
      icon: Search,
      match: (p: string) => p.startsWith("/search"),
    },
    {
      href: "/post",
      label: t("navPost"),
      icon: PlusSquare,
      match: (p: string) => p.startsWith("/post"),
    },
    {
      href: "/saved",
      label: t("navSaved"),
      icon: Bookmark,
      badge: savedIds.length,
      match: (p: string) => p.startsWith("/saved"),
    },
    {
      href: "/login",
      label: t("navProfile"),
      icon: User,
      match: (p: string) => p.startsWith("/login") || p.startsWith("/admin"),
    },
  ];

  return (
    <nav
      aria-label="Bottom navigation"
      className="fixed bottom-[calc(12px+env(safe-area-inset-bottom))] left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-[320px] -translate-x-1/2 rounded-full border border-[var(--border)] bg-[var(--background)]/80 px-2 py-1 backdrop-blur-md"
    >
      <div className="flex items-center justify-around">
        {items.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              title={item.label}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-11 min-w-[44px] flex-1 flex-col items-center justify-center rounded-full transition ${
                active
                  ? "text-[var(--foreground)]"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              <span className="sr-only">{item.label}</span>
              <div className="relative flex items-center justify-center">
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.8} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C8102E] px-1 text-[10px] text-[#F4F1EA]"
                  >
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </div>
              <span
                aria-hidden="true"
                className={`mt-1 h-1 w-1 rounded-full transition-opacity ${
                  active ? "bg-[#C8102E] opacity-100" : "opacity-0"
                }`}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
