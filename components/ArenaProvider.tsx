"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DISTRICTS } from "@/lib/districts";
import { translate } from "@/lib/i18n";
import type {
  ArenaUser,
  Locale,
  LocalizedText,
  PostAuthorRole,
  PostComment,
  UserRole,
} from "@/lib/arena-types";

export interface ToastItem {
  id: string;
  title: string;
  variant?: "success" | "error" | "info";
  undoLabel?: string;
  onUndo?: () => void;
}

interface SessionResponse {
  user?: {
    userId: string;
    email: string;
    displayName: string;
    phone?: string;
    role: UserRole;
  } | null;
}

interface ReportSubmission {
  targetType: "fixture" | "organizer";
  fixtureId: string;
  reason: LocalizedText;
  notes: string;
}

interface ArenaContextValue {
  locale: Locale;
  setLocale: (next: Locale, silent?: boolean) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  theme: "dark" | "light";
  toggleTheme: () => void;
  currentUser: ArenaUser | null;
  logout: () => void;
  deleteCurrentUserAccount: () => void;
  districts: typeof DISTRICTS;
  followedOrganizerIds: string[];
  toggleFollowOrganizer: (organizerId: string) => void;
  supportedPostIds: string[];
  togglePostReaction: (postId: string, kind: "support") => void;
  savedPostIds: string[];
  toggleSavePost: (postId: string) => void;
  postCommentsById: Record<string, PostComment[]>;
  addPostComment: (postId: string, content: string) => void;
  submitReport: (report: ReportSubmission) => void;
  toasts: ToastItem[];
  showToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
  isOffline: boolean;
}

const ArenaContext = createContext<ArenaContextValue | null>(null);
const themeSubscribers = new Set<() => void>();

function readTheme(): "dark" | "light" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function subscribeToTheme(listener: () => void) {
  themeSubscribers.add(listener);
  return () => themeSubscribers.delete(listener);
}

function updateDocumentTheme(next: "dark" | "light") {
  document.documentElement.classList.toggle("dark", next === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    "content",
    next === "dark" ? "#17191B" : "#F4F1EA"
  );
  themeSubscribers.forEach((listener) => listener());
}

function userFromSession(user: NonNullable<SessionResponse["user"]>): ArenaUser {
  const initials = user.displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return {
    id: user.userId,
    email: user.email,
    name: { en: user.displayName, ta: user.displayName },
    phone: user.phone ?? "",
    role: user.role,
    avatarInitials: initials || "AR",
    preferredDistricts: [],
    preferredSports: [],
  };
}

export function ArenaProvider({
  children,
  initialLocale = "en",
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const theme = useSyncExternalStore<"dark" | "light">(subscribeToTheme, readTheme, () => "dark");
  const [currentUser, setCurrentUser] = useState<ArenaUser | null>(null);
  const [followedOrganizerIds, setFollowedOrganizerIds] = useState<string[]>([]);
  const [supportedPostIds, setSupportedPostIds] = useState<string[]>([]);
  const [savedPostIds, setSavedPostIds] = useState<string[]>([]);
  const [postCommentsById, setPostCommentsById] = useState<Record<string, PostComment[]>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isOffline, setIsOffline] = useState(false);

  const setLocale = useCallback((next: Locale, silent = false) => {
    setLocaleState(next);
    if (!silent) {
      try {
        localStorage.setItem("arena_lang_v1", next);
      } catch {
        // The URL remains the source of truth when browser storage is unavailable.
      }
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale]
  );

  const toggleTheme = useCallback(() => {
    const next = theme === "dark" ? "light" : "dark";
    updateDocumentTheme(next);
    try {
      localStorage.setItem("arena_theme_v1", next);
    } catch {
      // Theme still changes for this session when browser storage is unavailable.
    }
  }, [theme]);

  const showToast = useCallback((toast: Omit<ToastItem, "id">) => {
    setToasts((items) => [...items, { ...toast, id: `${Date.now()}-${Math.random()}` }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const logout = useCallback(() => {
    void fetch("/api/auth/logout", { method: "POST" }).finally(() => {
      setCurrentUser(null);
      setSavedPostIds([]);
    });
  }, []);

  const deleteCurrentUserAccount = useCallback(() => logout(), [logout]);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => response.json() as Promise<SessionResponse>)
      .then((result) => {
        if (!active || !result.user) return;
        setCurrentUser(userFromSession(result.user));
        return fetch("/api/saved", { cache: "no-store" });
      })
      .then(async (response) => {
        if (!active || !response?.ok) return;
        const result = (await response.json()) as { items?: unknown };
        if (Array.isArray(result.items)) {
          setSavedPostIds(result.items.filter((item): item is string => typeof item === "string"));
        }
      })
      .catch(() => undefined);

    const updateNetwork = () => setIsOffline(!navigator.onLine);
    updateNetwork();
    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);
    return () => {
      active = false;
      window.removeEventListener("online", updateNetwork);
      window.removeEventListener("offline", updateNetwork);
    };
  }, []);

  const toggleFollowOrganizer = useCallback((organizerId: string) => {
    setFollowedOrganizerIds((ids) =>
      ids.includes(organizerId) ? ids.filter((id) => id !== organizerId) : [organizerId, ...ids]
    );
  }, []);

  const togglePostReaction = useCallback((postId: string) => {
    setSupportedPostIds((ids) =>
      ids.includes(postId) ? ids.filter((id) => id !== postId) : [postId, ...ids]
    );
  }, []);

  const toggleSavePost = useCallback((postId: string) => {
    if (!currentUser) {
      showToast({ title: t("common.signInRequired"), variant: "info" });
      return;
    }
    const wasSaved = savedPostIds.includes(postId);
    setSavedPostIds((ids) =>
      wasSaved ? ids.filter((id) => id !== postId) : [postId, ...ids]
    );
    void fetch("/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: postId, action: wasSaved ? "unsave" : "save" }),
    }).then((response) => {
      if (response.ok) return;
      setSavedPostIds((ids) =>
        wasSaved ? [postId, ...ids] : ids.filter((id) => id !== postId)
      );
      showToast({ title: t("common.tryAgain"), variant: "error" });
    }).catch(() => {
      setSavedPostIds((ids) =>
        wasSaved ? [postId, ...ids] : ids.filter((id) => id !== postId)
      );
      showToast({ title: t("common.tryAgain"), variant: "error" });
    });
  }, [currentUser, savedPostIds, showToast, t]);

  const addPostComment = useCallback((postId: string, content: string) => {
    if (!currentUser) {
      showToast({ title: t("common.signInRequired"), variant: "info" });
      return;
    }
    const authorRole: PostAuthorRole = currentUser.role === "organizer" ? "Organizer" : "Player";
    const comment: PostComment = {
      id: `${Date.now()}-${postId}`,
      authorName: currentUser.name,
      authorInitials: currentUser.avatarInitials,
      authorRole,
      content: { en: content, ta: content },
      createdAt: new Date().toISOString(),
      replies: [],
    };
    setPostCommentsById((items) => ({
      ...items,
      [postId]: [...(items[postId] ?? []), comment],
    }));
  }, [currentUser, showToast, t]);

  const submitReport = useCallback((report: ReportSubmission) => {
    void fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: report.targetType,
        fixtureId: report.fixtureId,
        reasonEn: report.reason.en,
        reasonTa: report.reason.ta,
        notes: report.notes,
      }),
    }).then((response) => {
      showToast({
        title: response.ok ? t("social.reportSent") : t("common.tryAgain"),
        variant: response.ok ? "success" : "error",
      });
    }).catch(() => showToast({ title: t("common.tryAgain"), variant: "error" }));
  }, [showToast, t]);

  const value = useMemo<ArenaContextValue>(() => ({
    locale,
    setLocale,
    t,
    theme,
    toggleTheme,
    currentUser,
    logout,
    deleteCurrentUserAccount,
    districts: DISTRICTS,
    followedOrganizerIds,
    toggleFollowOrganizer,
    supportedPostIds,
    togglePostReaction,
    savedPostIds,
    toggleSavePost,
    postCommentsById,
    addPostComment,
    submitReport,
    toasts,
    showToast,
    dismissToast,
    isOffline,
  }), [
    locale,
    setLocale,
    t,
    theme,
    toggleTheme,
    currentUser,
    logout,
    deleteCurrentUserAccount,
    followedOrganizerIds,
    toggleFollowOrganizer,
    supportedPostIds,
    togglePostReaction,
    savedPostIds,
    toggleSavePost,
    postCommentsById,
    addPostComment,
    submitReport,
    toasts,
    showToast,
    dismissToast,
    isOffline,
  ]);

  return <ArenaContext.Provider value={value}>{children}</ArenaContext.Provider>;
}

export function useArena() {
  const context = useContext(ArenaContext);
  if (!context) throw new Error("useArena must be used inside ArenaProvider");
  return context;
}
