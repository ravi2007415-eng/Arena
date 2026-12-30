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
import { removePushFromServer } from "./arena/push-client";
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
  syncFollowing: (id: string, following: boolean) => void;
  toggleFollowOrganizer: (organizerId: string) => void;
  supportedPostIds: string[];
  postLikeCounts: Record<string, number>;
  togglePostReaction: (postId: string, baseCount: number) => void;
  savedPostIds: string[];
  toggleSavePost: (postId: string) => void;
  postCommentsById: Record<string, PostComment[]>;
  addPostComment: (postId: string, content: string) => void;
  loadPostComments: (postId: string) => void;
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
    next === "dark" ? "#09090b" : "#ffffff"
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
  const [postLikeCounts, setPostLikeCounts] = useState<Record<string, number>>({});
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
    const next = { ...toast, id: `${Date.now()}-${Math.random()}` };
    setToasts(items => {
      const previous = items.filter(item => item.onUndo || item.title !== toast.title || item.variant !== toast.variant);
      return [...previous.slice(-1), next];
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const clearSession = useCallback(() => {
    setCurrentUser(null);
    setSavedPostIds([]);
    setSupportedPostIds([]);
    setFollowedOrganizerIds([]);
    setPostCommentsById({});
    setPostLikeCounts({});
    window.dispatchEvent(new Event("arena:activity"));
  }, []);

  const logout = useCallback(() => {
    // Unbind this browser's push endpoint while the session is still valid, then end the session.
    void removePushFromServer()
      .catch(() => undefined)
      .then(() => fetch("/api/auth/logout", { method: "POST" }))
      .then((response) => {
        if (!response.ok) throw new Error("Logout failed.");
        clearSession();
        // Discard retained route segments (messages, admin data and settings).
        window.location.replace(`/${locale}/profile`);
      })
      .catch(() => {
        showToast({ title: t("common.tryAgain"), variant: "error" });
      });
  }, [clearSession, showToast, t, locale]);

  // Called after DELETE /api/account has already cleared the server session and erased the data.
  const deleteCurrentUserAccount = clearSession;

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const result = (await response.json()) as SessionResponse;
        if (!active || !result.user) return;
        setCurrentUser(userFromSession(result.user));

        const [savedResponse, socialResponse] = await Promise.all([
          fetch("/api/saved", { cache: "no-store" }),
          fetch("/api/social/state", { cache: "no-store" }),
        ]);
        if (!active) return;

        if (savedResponse.ok) {
          const saved = (await savedResponse.json()) as { items?: unknown };
          if (Array.isArray(saved.items)) {
            setSavedPostIds(saved.items.filter((item): item is string => typeof item === "string"));
          }
        }

        if (socialResponse.ok) {
          const social = (await socialResponse.json()) as {
            likedPostIds?: unknown;
            followedIds?: unknown;
          };
          if (Array.isArray(social.likedPostIds)) {
            setSupportedPostIds(
              social.likedPostIds.filter((item): item is string => typeof item === "string")
            );
          }
          if (Array.isArray(social.followedIds)) {
            setFollowedOrganizerIds(
              social.followedIds.filter((item): item is string => typeof item === "string")
            );
          }
        }
      } catch {
        // Offline or storage unavailable: local state still works for this session.
      }
    })();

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

  const syncFollowing = useCallback((id: string, following: boolean) => {
    setFollowedOrganizerIds(ids => ids.includes(id) === following ? ids :
      following ? [id, ...ids] : ids.filter(item => item !== id));
  }, []);

  const toggleFollowOrganizer = useCallback((organizerId: string) => {
    if (!currentUser) {
      showToast({ title: t("common.signInRequired"), variant: "info" });
      return;
    }
    const wasFollowing = followedOrganizerIds.includes(organizerId);
    setFollowedOrganizerIds((ids) =>
      wasFollowing ? ids.filter((id) => id !== organizerId) : [organizerId, ...ids]
    );
    void fetch("/api/follows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetId: organizerId,
        action: wasFollowing ? "unfollow" : "follow",
      }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Follow failed");
        const result = await response.json();
        syncFollowing(organizerId, result.following === true);
        if (result.requested) showToast({ title: locale === "ta" ? "கோரிக்கை அனுப்பப்பட்டது." : "Follow request sent.", variant: "info" });
      })
      .catch(() => {
        setFollowedOrganizerIds((ids) => {
          if (!wasFollowing) return ids.filter((id) => id !== organizerId);
          return ids.includes(organizerId) ? ids : [organizerId, ...ids];
        });
        showToast({ title: t("common.tryAgain"), variant: "error" });
      });
  }, [currentUser, followedOrganizerIds, showToast, t, syncFollowing, locale]);

  const togglePostReaction = useCallback((postId: string, baseCount: number) => {
    if (!currentUser) {
      showToast({ title: t("common.signInRequired"), variant: "info" });
      return;
    }
    const wasLiked = supportedPostIds.includes(postId);
    setSupportedPostIds((ids) =>
      wasLiked ? ids.filter((id) => id !== postId) : [postId, ...ids]
    );
    setPostLikeCounts((counts) => ({
      ...counts,
      [postId]: Math.max(0, (counts[postId] ?? baseCount) + (wasLiked ? -1 : 1)),
    }));
    void fetch(`/api/posts/${encodeURIComponent(postId)}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: wasLiked ? "unlike" : "like" }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Like failed");
        const result = (await response.json()) as { count?: unknown };
        if (typeof result.count === "number") {
          const count = result.count;
          setPostLikeCounts((counts) => ({ ...counts, [postId]: count }));
        }
      })
      .catch(() => {
        setSupportedPostIds((ids) => {
          if (!wasLiked) return ids.filter((id) => id !== postId);
          return ids.includes(postId) ? ids : [postId, ...ids];
        });
        setPostLikeCounts((counts) => ({
          ...counts,
          [postId]: Math.max(0, (counts[postId] ?? baseCount) + (wasLiked ? 1 : -1)),
        }));
        showToast({ title: t("common.tryAgain"), variant: "error" });
      });
  }, [currentUser, supportedPostIds, showToast, t]);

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
    const authorRole: PostAuthorRole =
      currentUser.role === "organizer" || currentUser.role === "admin" || currentUser.role === "super_admin"
        ? "Organizer"
        : "Player";
    const tempId = `local-${Date.now()}-${postId}`;
    const comment: PostComment = {
      id: tempId,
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

    void fetch(`/api/posts/${encodeURIComponent(postId)}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Comment failed");
        const result = (await response.json()) as { comment?: PostComment };
        if (!result.comment) return;
        const savedComment = result.comment;
        setPostCommentsById((items) => ({
          ...items,
          [postId]: (items[postId] ?? []).map((item) =>
            item.id === tempId ? savedComment : item
          ),
        }));
      })
      .catch(() => {
        setPostCommentsById((items) => ({
          ...items,
          [postId]: (items[postId] ?? []).filter((item) => item.id !== tempId),
        }));
        showToast({ title: t("common.tryAgain"), variant: "error" });
      });
  }, [currentUser, showToast, t]);

  const loadPostComments = useCallback((postId: string) => {
    void fetch(`/api/posts/${encodeURIComponent(postId)}/comment`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const result = (await response.json()) as { data?: PostComment[] };
        if (!Array.isArray(result.data)) return;
        setPostCommentsById((items) => {
          const serverComments = result.data as PostComment[];
          const localOnly = (items[postId] ?? []).filter(
            (item) =>
              item.id.startsWith("local-") &&
              !serverComments.some((saved) => saved.id === item.id)
          );
          return { ...items, [postId]: [...serverComments, ...localOnly] };
        });
      })
      .catch(() => undefined);
  }, []);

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
    syncFollowing,
    toggleFollowOrganizer,
    supportedPostIds,
    postLikeCounts,
    togglePostReaction,
    savedPostIds,
    toggleSavePost,
    postCommentsById,
    addPostComment,
    loadPostComments,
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
    syncFollowing,
    toggleFollowOrganizer,
    supportedPostIds,
    postLikeCounts,
    togglePostReaction,
    savedPostIds,
    toggleSavePost,
    postCommentsById,
    addPostComment,
    loadPostComments,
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
