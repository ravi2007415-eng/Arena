"use client";

import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { useApp } from "./AppProviders";
import { ArenaLogo } from "./ArenaLogo";

export function TopBar() {
  const { theme, toggleTheme, lang, setLang } = useApp();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--background)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-12 max-w-lg items-center justify-between gap-2 px-3 sm:px-4">
        <Link
          href="/"
          className="inline-flex min-h-[44px] min-w-[44px] items-center"
        >
          <ArenaLogo />
        </Link>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "ta" : "en")}
            aria-label="Switch language"
            className="inline-flex h-11 min-w-[44px] items-center justify-center rounded px-2 text-sm text-[var(--foreground)] transition hover:bg-black/5 dark:hover:bg-white/10"
          >
            {lang === "en" ? "தமிழ்" : "EN"}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light or dark mode"
            className="flex h-11 w-11 items-center justify-center rounded text-[var(--foreground)] transition hover:bg-black/5 dark:hover:bg-white/10"
          >
            {theme === "dark" ? (
              <Sun className="h-4.5 w-4.5" />
            ) : (
              <Moon className="h-4.5 w-4.5" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
