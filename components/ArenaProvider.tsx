"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEMO_USERS,
  DISTRICTS_SEED,
  FIXTURES_SEED,
  INITIAL_AUDIT_LOGS,
  INITIAL_FOLLOWED_SPORTS,
  INITIAL_FOLLOWED_TEAMS,
  INITIAL_FOLLOWED_TOURNAMENTS,
  INITIAL_REPORTS,
  INITIAL_SAVED_FIXTURES,
  NOTIFICATIONS_SEED,
  PLAYERS_SEED,
  POSTS_SEED,
  TEAMS_SEED,
  TOURNAMENTS_SEED,
  VENUES_SEED,
} from "@/lib/arena-seed";
import type {
  ArenaTournament,
  AuditLogItem,
  DemoUser,
  FeedPost,
  Fixture,
  FixtureEvent,
  FixtureStatus,
  Locale,
  LocalizedText,
  NotificationItem,
  NotificationPrefs,
  PlayerListing,
  PostComment,
  ReminderItem,
  ReportItem,
  SportId,
  Team,
  UserRole,
  Venue,
} from "@/lib/arena-types";
import { translate } from "@/lib/i18n";
import { canAccessAdmin } from "@/lib/rbac";

export interface ToastItem {
  id: string;
  title: string;
  variant?: "success" | "error" | "info";
  undoLabel?: string;
  onUndo?: () => void;
}

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

interface PersistedWorkspace {
  demoMode: boolean;
  currentUserId: string | null;
  users: DemoUser[];
  fixtures: Fixture[];
  teams: Team[];
  tournaments: ArenaTournament[];
  venues: Venue[];
  notifications: NotificationItem[];
  reminders: ReminderItem[];
  savedFixtureIds: string[];
  savedVenueIds: string[];
  followedTeamIds: string[];
  followedSportIds: SportId[];
  followedTournamentIds: string[];
  recentlyViewedIds: string[];
  reports: ReportItem[];
  auditLogs: AuditLogItem[];
  notificationPrefs: NotificationPrefs;
  manualDistrict: string | null;
  selectedRadiusKm: number;
  posts: FeedPost[];
  players: PlayerListing[];
  supportedPostIds: string[];
  interestedPostIds: string[];
  attendingPostIds: string[];
  joinedPlayerPostIds: string[];
  savedPostIds: string[];
  hiddenPostIds: string[];
  followedOrganizerIds: string[];
}

const STORAGE_KEY = "arena_platform_state_v2";
const LANG_KEY = "arena_lang_v1";
const THEME_KEY = "arena_theme_v1";

const DEFAULT_PREFS: NotificationPrefs = {
  matchReminders: true,
  liveScoreAlerts: true,
  followedTeams: true,
  districtUpdates: true,
  weatherWarnings: true,
};

function createInitialWorkspace(): PersistedWorkspace {
  return {
    demoMode: true,
    currentUserId: "user-viewer",
    users: structuredClone(DEMO_USERS),
    fixtures: structuredClone(FIXTURES_SEED),
    teams: structuredClone(TEAMS_SEED),
    tournaments: structuredClone(TOURNAMENTS_SEED),
    venues: structuredClone(VENUES_SEED),
    notifications: structuredClone(NOTIFICATIONS_SEED),
    reminders: [],
    savedFixtureIds: [...INITIAL_SAVED_FIXTURES],
    savedVenueIds: ["venue-voc-erode"],
    followedTeamIds: [...INITIAL_FOLLOWED_TEAMS],
    followedSportIds: [...INITIAL_FOLLOWED_SPORTS] as SportId[],
    followedTournamentIds: [...INITIAL_FOLLOWED_TOURNAMENTS],
    recentlyViewedIds: ["fix-erode-volleyball-live", "fix-kovai-cricket-live"],
    reports: structuredClone(INITIAL_REPORTS),
    auditLogs: structuredClone(INITIAL_AUDIT_LOGS),
    notificationPrefs: { ...DEFAULT_PREFS },
    manualDistrict: "erode",
    selectedRadiusKm: 50,
    posts: structuredClone(POSTS_SEED),
    players: structuredClone(PLAYERS_SEED),
    supportedPostIds: ["post-volleyball-erode"],
    interestedPostIds: ["post-volleyball-erode"],
    attendingPostIds: [],
    joinedPlayerPostIds: [],
    savedPostIds: ["post-volleyball-erode"],
    hiddenPostIds: [],
    followedOrganizerIds: ["user-organizer"],
  };
}

export type LiveScoreActionType =
  | "volleyball_point"
  | "volleyball_set"
  | "cricket_run_1"
  | "cricket_four"
  | "cricket_six"
  | "cricket_wicket"
  | "football_goal"
  | "football_card"
  | "kabaddi_raid"
  | "kabaddi_super_raid"
  | "kabaddi_tackle"
  | "basketball_2pt"
  | "basketball_3pt"
  | "timeout"
  | "break"
  | "complete_match";

interface ArenaContextValue {
  locale: Locale;
  setLocale: (next: Locale, silent?: boolean) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  theme: "dark" | "light";
  toggleTheme: () => void;
  demoMode: boolean;
  setDemoMode: (enabled: boolean) => void;
  resetCounter: number;
  resetDemoData: (resetLanguageToo?: boolean) => void;
  currentUser: DemoUser | null;
  users: DemoUser[];
  loginAsDemo: (emailOrRole: string) => boolean;
  signUpDemoUser: (input: { name: string; email: string; phone?: string }) => void;
  logout: () => void;
  updateCurrentUser: (patch: Partial<DemoUser>) => void;
  deleteCurrentUserAccount: () => void;
  suspendUser: (userId: string) => void;
  changeUserRole: (userId: string, role: UserRole) => void;
  fixtures: Fixture[];
  teams: Team[];
  tournaments: ArenaTournament[];
  venues: Venue[];
  districts: typeof DISTRICTS_SEED;
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  reminders: ReminderItem[];
  savedFixtureIds: string[];
  savedVenueIds: string[];
  followedTeamIds: string[];
  followedSportIds: SportId[];
  followedTournamentIds: string[];
  recentlyViewedIds: string[];
  reports: ReportItem[];
  auditLogs: AuditLogItem[];
  notificationPrefs: NotificationPrefs;
  updateNotificationPrefs: (patch: Partial<NotificationPrefs>) => void;
  toggleSaveFixture: (fixtureId: string) => void;
  toggleSaveVenue: (venueId: string) => void;
  toggleFollowTeam: (teamId: string) => void;
  toggleFollowSport: (sportId: SportId) => void;
  toggleFollowTournament: (tournamentId: string) => void;
  addReminder: (fixtureId: string, minutesBefore?: number) => void;
  recordRecentlyViewed: (fixtureId: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  pushNotification: (item: Omit<NotificationItem, "id" | "createdAt" | "read">) => void;
  createFixture: (fixture: Fixture) => void;
  updateFixture: (id: string, patch: Partial<Fixture>) => void;
  updateFixtureStatus: (id: string, status: FixtureStatus, approved?: boolean) => void;
  deleteFixture: (id: string) => void;
  createTournament: (tournament: ArenaTournament) => void;
  addTournamentAnnouncement: (tournamentId: string, text: LocalizedText) => void;
  createTeam: (team: Team) => void;
  createVenue: (venue: Venue) => void;
  triggerLiveEvent: (
    fixtureId: string,
    action: LiveScoreActionType,
    side?: "home" | "away"
  ) => void;
  submitReport: (report: Omit<ReportItem, "id" | "status" | "createdAt">) => void;
  resolveReport: (reportId: string, status: "resolved" | "dismissed", rejectFixture?: boolean) => void;
  toasts: ToastItem[];
  showToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
  confirmDialog: ConfirmOptions | null;
  askConfirm: (options: ConfirmOptions) => void;
  closeConfirm: () => void;
  userLocation: { lat: number; lng: number } | null;
  locationStatus: "idle" | "requesting" | "granted" | "denied";
  manualDistrict: string | null;
  setManualDistrict: (districtId: string | null) => void;
  requestLocation: () => void;
  clearLocation: () => void;
  isOffline: boolean;
  posts: FeedPost[];
  players: PlayerListing[];
  supportedPostIds: string[];
  interestedPostIds: string[];
  attendingPostIds: string[];
  joinedPlayerPostIds: string[];
  savedPostIds: string[];
  hiddenPostIds: string[];
  followedOrganizerIds: string[];
  selectedRadiusKm: number;
  setSelectedRadiusKm: (km: number) => void;
  composerOpen: boolean;
  setComposerOpen: (open: boolean) => void;
  pendingNewPostsCount: number;
  simulateNewPostArrival: () => void;
  loadPendingNewPosts: () => void;
  togglePostReaction: (postId: string, kind: "support" | "interested" | "attending") => void;
  joinPostAsPlayer: (postId: string) => void;
  toggleSavePost: (postId: string) => void;
  hidePost: (postId: string) => void;
  toggleFollowOrganizer: (organizerId: string) => void;
  addPostComment: (postId: string, content: string, parentCommentId?: string) => void;
  createSocialPost: (post: FeedPost) => void;
  approveSocialPost: (postId: string, approved: boolean) => void;
}

const ArenaContext = createContext<ArenaContextValue | null>(null);

export function ArenaProvider({
  children,
  initialLocale = "en",
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [workspace, setWorkspace] = useState<PersistedWorkspace>(() =>
    createInitialWorkspace()
  );
  const [hydrated, setHydrated] = useState(false);
  const [resetCounter, setResetCounter] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmOptions | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<
    "idle" | "requesting" | "granted" | "denied"
  >("idle");
  const [isOffline, setIsOffline] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [pendingNewPosts, setPendingNewPosts] = useState<FeedPost[]>([]);

  // Hydrate persisted state asynchronously from localStorage once mounted
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedTheme = localStorage.getItem(THEME_KEY);
        if (savedTheme === "light" || savedTheme === "dark") {
          setTheme(savedTheme);
        }
        const savedLang = localStorage.getItem(LANG_KEY);
        if (!initialLocale && (savedLang === "en" || savedLang === "ta")) {
          setLocaleState(savedLang);
        }
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;
          setWorkspace((prev) => ({
            ...prev,
            ...parsed,
            users: parsed.users?.length ? parsed.users : prev.users,
            fixtures: parsed.fixtures?.length ? parsed.fixtures : prev.fixtures,
            posts: parsed.posts?.length ? parsed.posts : prev.posts,
            players: parsed.players?.length ? parsed.players : prev.players,
            teams: parsed.teams?.length ? parsed.teams : prev.teams,
            tournaments: parsed.tournaments?.length ? parsed.tournaments : prev.tournaments,
            venues: parsed.venues?.length ? parsed.venues : prev.venues,
          }));
        }
      } catch {
        // Ignore storage errors
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [initialLocale]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore quota issues
    }
  }, [workspace, hydrated]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      localStorage.setItem(LANG_KEY, locale);
    } catch {
      // Ignore
    }
  }, [locale]);

  useEffect(() => {
    const syncOnline = () => setIsOffline(!navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) =>
      translate(locale, key, vars),
    [locale]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  const setLocale = useCallback(
    (next: Locale, silent = false) => {
      setLocaleState(next);
      if (!silent) {
        showToast({
          title: translate(next, "common.languageChanged"),
          variant: "info",
        });
      }
    },
    [showToast]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const currentUser = useMemo(
    () => workspace.users.find((u) => u.id === workspace.currentUserId) ?? null,
    [workspace.users, workspace.currentUserId]
  );

  const addAudit = useCallback(
    (
      prev: PersistedWorkspace,
      action: LocalizedText,
      target: string
    ): AuditLogItem[] => {
      const actor =
        prev.users.find((u) => u.id === prev.currentUserId) ?? DEMO_USERS[0];
      return [
        {
          id: `aud-${Date.now()}`,
          actorEmail: actor.email,
          actorRole: actor.role,
          action,
          target,
          createdAt: new Date().toISOString(),
        },
        ...prev.auditLogs.slice(0, 49),
      ];
    },
    []
  );

  const setDemoMode = useCallback((enabled: boolean) => {
    setWorkspace((prev) => ({ ...prev, demoMode: enabled }));
  }, []);

  const resetDemoData = useCallback(
    (resetLanguageToo = false) => {
      const fresh = createInitialWorkspace();
      setWorkspace(fresh);
      setUserLocation(null);
      setLocationStatus("idle");
      setResetCounter((c) => c + 1);
      if (resetLanguageToo) {
        setLocaleState("en");
      }
      void fetch("/api/demo/reset", { method: "POST" }).catch(() => {});
      showToast({
        title: translate(resetLanguageToo ? "en" : locale, "common.demoResetDone"),
        variant: "success",
      });
    },
    [locale, showToast]
  );

  const loginAsDemo = useCallback(
    (emailOrRole: string): boolean => {
      const needle = emailOrRole.trim().toLowerCase();
      const found = workspace.users.find(
        (u) => u.email.toLowerCase() === needle || u.role === needle
      );
      if (!found) return false;
      if (found.suspended) {
        showToast({
          title: "Account suspended by Admin",
          variant: "error",
        });
        return false;
      }
      setWorkspace((prev) => ({
        ...prev,
        demoMode: true,
        currentUserId: found.id,
      }));
      showToast({
        title: `${found.name[locale]} (${found.role})`,
        variant: "success",
      });
      return true;
    },
    [workspace.users, locale, showToast]
  );

  const signUpDemoUser = useCallback(
    (input: { name: string; email: string; phone?: string }) => {
      const cleanName = input.name.trim();
      const parts = cleanName.split(/\s+/);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
          : cleanName.slice(0, 2).toUpperCase();
      const newUser: DemoUser = {
        id: `user-${Date.now()}`,
        email: input.email.trim().toLowerCase(),
        name: { en: cleanName, ta: cleanName },
        phone: input.phone?.trim() || "+91 98400 00000",
        role: "organizer",
        avatarInitials: initials || "AR",
        preferredDistricts: ["chennai"],
        preferredSports: ["volleyball"],
      };
      setWorkspace((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        currentUserId: newUser.id,
      }));
      showToast({
        title: translate(locale, "validation.fixtureCreated").includes("ப")
          ? `${cleanName} கணக்கு உருவாக்கப்பட்டது`
          : `Signed in as ${cleanName}`,
        variant: "success",
      });
    },
    [locale, showToast]
  );

  const logout = useCallback(() => {
    setWorkspace((prev) => ({ ...prev, currentUserId: null }));
    showToast({ title: translate(locale, "navigation.logout"), variant: "info" });
  }, [locale, showToast]);

  const updateCurrentUser = useCallback((patch: Partial<DemoUser>) => {
    setWorkspace((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === prev.currentUserId ? { ...u, ...patch, role: u.role } : u
      ),
    }));
  }, []);

  const deleteCurrentUserAccount = useCallback(() => {
    setWorkspace((prev) => {
      const targetId = prev.currentUserId;
      if (!targetId) return prev;
      return {
        ...prev,
        currentUserId: null,
        users: prev.users.filter((u) => u.id !== targetId),
        auditLogs: addAudit(
          prev,
          { en: "Deleted user account", ta: "பயனர் கணக்கு நீக்கப்பட்டது" },
          targetId
        ),
      };
    });
    showToast({ title: translate(locale, "navigation.deleteAccount"), variant: "info" });
  }, [addAudit, locale, showToast]);

  const suspendUser = useCallback(
    (userId: string) => {
      setWorkspace((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, suspended: !u.suspended } : u
        ),
        auditLogs: addAudit(
          prev,
          { en: "Toggled user suspension", ta: "பயனர் முடக்க நிலை மாற்றப்பட்டது" },
          userId
        ),
      }));
      showToast({ title: translate(locale, "admin.users"), variant: "info" });
    },
    [addAudit, locale, showToast]
  );

  const changeUserRole = useCallback(
    (userId: string, role: UserRole) => {
      setWorkspace((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
        auditLogs: addAudit(
          prev,
          { en: `Changed role to ${role}`, ta: `பொறுப்பு ${role} ஆக மாற்றப்பட்டது` },
          userId
        ),
      }));
      showToast({ title: `${role}`, variant: "success" });
    },
    [addAudit, showToast]
  );

  const toggleSaveFixture = useCallback(
    (fixtureId: string) => {
      const wasSaved = workspace.savedFixtureIds.includes(fixtureId);
      setWorkspace((prev) => ({
        ...prev,
        savedFixtureIds: wasSaved
          ? prev.savedFixtureIds.filter((id) => id !== fixtureId)
          : [fixtureId, ...prev.savedFixtureIds],
        fixtures: prev.fixtures.map((f) =>
          f.id === fixtureId
            ? { ...f, savedCount: Math.max(0, f.savedCount + (wasSaved ? -1 : 1)) }
            : f
        ),
      }));
      showToast({
        title: translate(
          locale,
          wasSaved ? "fixtures.fixtureUnsaved" : "fixtures.fixtureSaved"
        ),
        variant: "success",
        undoLabel: translate(locale, "common.undo"),
        onUndo: () => {
          setWorkspace((prev) => ({
            ...prev,
            savedFixtureIds: wasSaved
              ? [fixtureId, ...prev.savedFixtureIds]
              : prev.savedFixtureIds.filter((id) => id !== fixtureId),
          }));
        },
      });
    },
    [workspace.savedFixtureIds, locale, showToast]
  );

  const toggleSaveVenue = useCallback(
    (venueId: string) => {
      const wasSaved = workspace.savedVenueIds.includes(venueId);
      setWorkspace((prev) => ({
        ...prev,
        savedVenueIds: wasSaved
          ? prev.savedVenueIds.filter((id) => id !== venueId)
          : [venueId, ...prev.savedVenueIds],
      }));
      showToast({
        title: translate(locale, wasSaved ? "common.unsave" : "common.saved"),
        variant: "success",
      });
    },
    [workspace.savedVenueIds, locale, showToast]
  );

  const toggleFollowTeam = useCallback(
    (teamId: string) => {
      const wasFollowed = workspace.followedTeamIds.includes(teamId);
      setWorkspace((prev) => ({
        ...prev,
        followedTeamIds: wasFollowed
          ? prev.followedTeamIds.filter((id) => id !== teamId)
          : [teamId, ...prev.followedTeamIds],
      }));
      showToast({
        title: translate(
          locale,
          wasFollowed ? "teams.teamUnfollowed" : "teams.teamFollowed"
        ),
        variant: "success",
      });
    },
    [workspace.followedTeamIds, locale, showToast]
  );

  const toggleFollowSport = useCallback(
    (sportId: SportId) => {
      const wasFollowed = workspace.followedSportIds.includes(sportId);
      setWorkspace((prev) => ({
        ...prev,
        followedSportIds: wasFollowed
          ? prev.followedSportIds.filter((id) => id !== sportId)
          : [sportId, ...prev.followedSportIds],
      }));
      showToast({
        title: translate(
          locale,
          wasFollowed ? "common.unsave" : "sports.followingSport"
        ),
        variant: "success",
      });
    },
    [workspace.followedSportIds, locale, showToast]
  );

  const toggleFollowTournament = useCallback(
    (tournamentId: string) => {
      const wasFollowed = workspace.followedTournamentIds.includes(tournamentId);
      setWorkspace((prev) => ({
        ...prev,
        followedTournamentIds: wasFollowed
          ? prev.followedTournamentIds.filter((id) => id !== tournamentId)
          : [tournamentId, ...prev.followedTournamentIds],
      }));
      showToast({
        title: translate(locale, wasFollowed ? "common.unsave" : "common.following"),
        variant: "success",
      });
    },
    [workspace.followedTournamentIds, locale, showToast]
  );

  const addReminder = useCallback(
    (fixtureId: string, minutesBefore = 60) => {
      setWorkspace((prev) => {
        if (prev.reminders.some((r) => r.fixtureId === fixtureId)) return prev;
        const fix = prev.fixtures.find((f) => f.id === fixtureId);
        const reminder: ReminderItem = {
          id: `rem-${Date.now()}`,
          fixtureId,
          remindBeforeMinutes: minutesBefore,
          createdAt: new Date().toISOString(),
        };
        const notif: NotificationItem = {
          id: `notif-${Date.now()}`,
          category: "fixtures",
          title: {
            en: `Reminder set: ${fix?.title.en ?? "Fixture"}`,
            ta: `நினைவூட்டல் அமைக்கப்பட்டது: ${fix?.title.ta ?? "போட்டி"}`,
          },
          body: {
            en: `You will be reminded ${minutesBefore} minutes before kickoff.`,
            ta: `போட்டிக்கு ${minutesBefore} நிமிடங்களுக்கு முன் நினைவூட்டப்படுவீர்கள்.`,
          },
          fixtureId,
          createdAt: new Date().toISOString(),
          read: false,
        };
        return {
          ...prev,
          reminders: [reminder, ...prev.reminders],
          notifications: [notif, ...prev.notifications],
        };
      });
      showToast({
        title: translate(locale, "fixtures.reminderAdded"),
        variant: "success",
      });
    },
    [locale, showToast]
  );

  const recordRecentlyViewed = useCallback((fixtureId: string) => {
    setWorkspace((prev) => {
      const next = [
        fixtureId,
        ...prev.recentlyViewedIds.filter((id) => id !== fixtureId),
      ].slice(0, 8);
      return { ...prev, recentlyViewedIds: next };
    });
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    showToast({
      title: translate(locale, "notifications.allRead"),
      variant: "success",
    });
  }, [locale, showToast]);

  const pushNotification = useCallback(
    (item: Omit<NotificationItem, "id" | "createdAt" | "read">) => {
      setWorkspace((prev) => ({
        ...prev,
        notifications: [
          {
            ...item,
            id: `notif-${Date.now()}`,
            createdAt: new Date().toISOString(),
            read: false,
          },
          ...prev.notifications,
        ],
      }));
    },
    []
  );

  const updateNotificationPrefs = useCallback(
    (patch: Partial<NotificationPrefs>) => {
      setWorkspace((prev) => ({
        ...prev,
        notificationPrefs: { ...prev.notificationPrefs, ...patch },
      }));
      showToast({ title: translate(locale, "common.saved"), variant: "success" });
    },
    [locale, showToast]
  );

  const createFixture = useCallback(
    (fixture: Fixture) => {
      setWorkspace((prev) => {
        const actor = prev.users.find((u) => u.id === prev.currentUserId);
        const isAdminActor = canAccessAdmin(actor?.role);
        const stored: Fixture = {
          ...fixture,
          approved: fixture.isDraft ? false : isAdminActor,
          status: fixture.isDraft
            ? "pending"
            : isAdminActor
            ? fixture.status
            : "pending",
        };
        const notif: NotificationItem = {
          id: `notif-${Date.now()}`,
          category: "fixtures",
          title: {
            en: stored.approved
              ? `Published: ${stored.title.en}`
              : `Submitted: ${stored.title.en}`,
            ta: stored.approved
              ? `வெளியிடப்பட்டது: ${stored.title.ta}`
              : `சமர்ப்பிக்கப்பட்டது: ${stored.title.ta}`,
          },
          body: {
            en: stored.approved
              ? "Match is now live on the Tamil Nadu schedule."
              : "Pending Admin review before appearing publicly.",
            ta: stored.approved
              ? "போட்டி தமிழ்நாடு அட்டவணையில் சேர்க்கப்பட்டது."
              : "பொதுப் பட்டியலில் தோன்றுவதற்கு முன் நிர்வாகி ஒப்புதலுக்காகக் காத்திருக்கிறது.",
          },
          fixtureId: stored.id,
          createdAt: new Date().toISOString(),
          read: false,
        };
        return {
          ...prev,
          fixtures: [stored, ...prev.fixtures],
          notifications: [notif, ...prev.notifications],
          auditLogs: addAudit(
            prev,
            {
              en: `Created fixture ${stored.title.en}`,
              ta: `${stored.title.ta} போட்டி உருவாக்கப்பட்டது`,
            },
            stored.id
          ),
        };
      });
      showToast({
        title: translate(locale, "validation.fixtureSubmitted"),
        variant: "success",
      });
    },
    [addAudit, locale, showToast]
  );

  const updateFixture = useCallback(
    (id: string, patch: Partial<Fixture>) => {
      setWorkspace((prev) => ({
        ...prev,
        fixtures: prev.fixtures.map((f) => (f.id === id ? { ...f, ...patch } : f)),
        auditLogs: addAudit(
          prev,
          { en: "Updated fixture details", ta: "போட்டி விவரங்கள் புதுப்பிக்கப்பட்டன" },
          id
        ),
      }));
      showToast({ title: translate(locale, "validation.fixtureUpdated"), variant: "success" });
    },
    [addAudit, locale, showToast]
  );

  const updateFixtureStatus = useCallback(
    (id: string, status: FixtureStatus, approved?: boolean) => {
      setWorkspace((prev) => {
        const target = prev.fixtures.find((f) => f.id === id);
        const updatedFixtures = prev.fixtures.map((f) =>
          f.id === id
            ? {
                ...f,
                status,
                approved: approved !== undefined ? approved : f.approved,
                isDraft: false,
              }
            : f
        );
        const notif: NotificationItem | null = target
          ? {
              id: `notif-${Date.now()}`,
              category: "fixtures",
              title: {
                en: `Fixture ${status}: ${target.title.en}`,
                ta: `போட்டி நிலை (${status}): ${target.title.ta}`,
              },
              body: {
                en: `Updated by Arena moderation desk.`,
                ta: `Arena நிர்வாகப் பலகத்தால் புதுப்பிக்கப்பட்டது.`,
              },
              fixtureId: id,
              createdAt: new Date().toISOString(),
              read: false,
            }
          : null;

        return {
          ...prev,
          fixtures: updatedFixtures,
          notifications: notif ? [notif, ...prev.notifications] : prev.notifications,
          auditLogs: addAudit(
            prev,
            {
              en: `Set fixture status to ${status}`,
              ta: `போட்டி நிலை ${status} ஆக மாற்றப்பட்டது`,
            },
            id
          ),
        };
      });
      showToast({
        title:
          status === "upcoming"
            ? translate(locale, "admin.approvedMsg")
            : status === "rejected"
            ? translate(locale, "admin.rejectedMsg")
            : status === "postponed"
            ? translate(locale, "admin.postponedMsg")
            : translate(locale, "admin.cancelledMsg"),
        variant: status === "rejected" || status === "cancelled" ? "info" : "success",
      });
    },
    [addAudit, locale, showToast]
  );

  const deleteFixture = useCallback(
    (id: string) => {
      setWorkspace((prev) => ({
        ...prev,
        fixtures: prev.fixtures.filter((f) => f.id !== id),
        savedFixtureIds: prev.savedFixtureIds.filter((s) => s !== id),
        auditLogs: addAudit(
          prev,
          { en: "Deleted fixture", ta: "போட்டி நீக்கப்பட்டது" },
          id
        ),
      }));
      showToast({ title: translate(locale, "common.delete"), variant: "info" });
    },
    [addAudit, locale, showToast]
  );

  const createTournament = useCallback(
    (tournament: ArenaTournament) => {
      setWorkspace((prev) => ({
        ...prev,
        tournaments: [tournament, ...prev.tournaments],
        auditLogs: addAudit(
          prev,
          {
            en: `Created tournament ${tournament.name.en}`,
            ta: `${tournament.name.ta} தொடர் உருவாக்கப்பட்டது`,
          },
          tournament.id
        ),
      }));
      showToast({
        title: translate(locale, "tournaments.createTournament"),
        variant: "success",
      });
    },
    [addAudit, locale, showToast]
  );

  const addTournamentAnnouncement = useCallback(
    (tournamentId: string, text: LocalizedText) => {
      setWorkspace((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((tr) =>
          tr.id === tournamentId
            ? { ...tr, announcements: [text, ...tr.announcements] }
            : tr
        ),
      }));
      showToast({ title: translate(locale, "tournaments.announcements"), variant: "success" });
    },
    [locale, showToast]
  );

  const createTeam = useCallback(
    (team: Team) => {
      setWorkspace((prev) => ({
        ...prev,
        teams: [team, ...prev.teams],
        auditLogs: addAudit(
          prev,
          { en: `Added team ${team.name.en}`, ta: `${team.name.ta} அணி சேர்க்கப்பட்டது` },
          team.id
        ),
      }));
      showToast({ title: team.name[locale], variant: "success" });
    },
    [addAudit, locale, showToast]
  );

  const createVenue = useCallback(
    (venue: Venue) => {
      setWorkspace((prev) => ({
        ...prev,
        venues: [venue, ...prev.venues],
      }));
      showToast({ title: venue.name[locale], variant: "success" });
    },
    [locale, showToast]
  );

  const triggerLiveEvent = useCallback(
    (
      fixtureId: string,
      action: LiveScoreActionType,
      side: "home" | "away" = "home"
    ) => {
      let eventLabelEn = "Score updated";
      let eventLabelTa = "மதிப்பெண் புதுப்பிக்கப்பட்டது";

      setWorkspace((prev) => {
        const nextFixtures = prev.fixtures.map((fix) => {
          if (fix.id !== fixtureId) return fix;
          const ls = { ...fix.liveScore };
          let status: FixtureStatus = "live";
          let evType: FixtureEvent["type"] = "point";

          if (action === "volleyball_point") {
            const sets = ls.volleyballSets
              ? ls.volleyballSets.map((s) => ({ ...s }))
              : [{ home: 0, away: 0 }];
            const cur = sets[sets.length - 1];
            if (side === "home") cur.home += 1;
            else cur.away += 1;
            ls.volleyballSets = sets;
            ls.periodLabel = {
              en: `Set ${sets.length} • ${cur.home}–${cur.away}`,
              ta: `செட் ${sets.length} • ${cur.home}–${cur.away}`,
            };
            eventLabelEn = `Point scored (${cur.home}–${cur.away})`;
            eventLabelTa = `புள்ளி (${cur.home}–${cur.away})`;
          } else if (action === "volleyball_set") {
            evType = "set_won";
            if (side === "home") ls.homeScore += 1;
            else ls.awayScore += 1;
            const sets = ls.volleyballSets ? [...ls.volleyballSets, { home: 0, away: 0 }] : [{ home: 25, away: 20 }];
            ls.volleyballSets = sets;
            ls.periodLabel = {
              en: `Set ${sets.length} starting`,
              ta: `செட் ${sets.length} தொடக்கம்`,
            };
            eventLabelEn = "Set won!";
            eventLabelTa = "செட் வெற்றி!";
          } else if (
            action === "cricket_run_1" ||
            action === "cricket_four" ||
            action === "cricket_six"
          ) {
            const runs = action === "cricket_six" ? 6 : action === "cricket_four" ? 4 : 1;
            evType = runs >= 4 ? "boundary" : "point";
            if (side === "home") ls.homeScore += runs;
            else ls.awayScore += runs;
            if (ls.cricketInnings) {
              const ci = { ...ls.cricketInnings };
              if (side === "home") ci.homeRuns += runs;
              else ci.awayRuns += runs;
              ci.recentBalls = [...ci.recentBalls.slice(-5), String(runs)];
              ls.cricketInnings = ci;
            }
            eventLabelEn = runs === 6 ? "SIX hit!" : runs === 4 ? "FOUR boundary!" : "Single run";
            eventLabelTa = runs === 6 ? "சிக்ஸர்!" : runs === 4 ? "பவுண்டரி 4!" : "1 ரன்";
          } else if (action === "cricket_wicket") {
            evType = "wicket";
            if (ls.cricketInnings) {
              const ci = { ...ls.cricketInnings };
              if (side === "home") ci.homeWickets = Math.min(10, ci.homeWickets + 1);
              else ci.awayWickets = Math.min(10, ci.awayWickets + 1);
              ci.recentBalls = [...ci.recentBalls.slice(-5), "W"];
              ls.cricketInnings = ci;
            }
            eventLabelEn = "WICKET fallen!";
            eventLabelTa = "விக்கெட் வீழ்ந்தது!";
          } else if (action === "football_goal") {
            evType = "goal";
            if (side === "home") ls.homeScore += 1;
            else ls.awayScore += 1;
            eventLabelEn = "GOAL scored!";
            eventLabelTa = "கோல் அடிக்கப்பட்டது!";
          } else if (action === "football_card") {
            evType = "card";
            eventLabelEn = "Yellow card shown";
            eventLabelTa = "மஞ்சள் அட்டை வழங்கப்பட்டது";
          } else if (action === "kabaddi_raid" || action === "kabaddi_super_raid" || action === "kabaddi_tackle") {
            evType = "raid";
            const pts = action === "kabaddi_super_raid" ? 3 : 1;
            if (side === "home") ls.homeScore += pts;
            else ls.awayScore += pts;
            if (ls.kabaddiStats) {
              const kb = { ...ls.kabaddiStats };
              if (action === "kabaddi_tackle") {
                if (side === "home") kb.homeTacklePoints += 1;
                else kb.awayTacklePoints += 1;
              } else {
                if (side === "home") kb.homeRaidPoints += pts;
                else kb.awayRaidPoints += pts;
              }
              ls.kabaddiStats = kb;
            }
            eventLabelEn =
              action === "kabaddi_super_raid"
                ? "Super Raid (+3)!"
                : action === "kabaddi_tackle"
                ? "Tackle point (+1)!"
                : "Raid point (+1)";
            eventLabelTa =
              action === "kabaddi_super_raid"
                ? "சூப்பர் ரெய்டு (+3)!"
                : action === "kabaddi_tackle"
                ? "டேக்கிள் புள்ளி (+1)!"
                : "ரெய்டு புள்ளி (+1)";
          } else if (action === "basketball_2pt" || action === "basketball_3pt") {
            const pts = action === "basketball_3pt" ? 3 : 2;
            if (side === "home") ls.homeScore += pts;
            else ls.awayScore += pts;
            eventLabelEn = pts === 3 ? "Three-pointer!" : "2-point basket";
            eventLabelTa = pts === 3 ? "3-புள்ளி கூடை!" : "2-புள்ளி கூடை";
          } else if (action === "timeout") {
            evType = "timeout";
            eventLabelEn = "Official timeout called";
            eventLabelTa = "அதிகாரப்பூர்வ இடைவேளை";
          } else if (action === "break") {
            evType = "status";
            status = "break";
            ls.periodLabel = { en: "Half-Time Break", ta: "அரைநேர இடைவேளை" };
            eventLabelEn = "Match on break";
            eventLabelTa = "இடைவேளை";
          } else if (action === "complete_match") {
            evType = "status";
            status = "completed";
            ls.periodLabel = { en: "Full Time", ta: "முழு நேரம்" };
            eventLabelEn = "Match completed";
            eventLabelTa = "போட்டி முடிந்தது";
          }

          ls.lastUpdated = new Date().toISOString();
          const newEvent: FixtureEvent = {
            id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            minuteOrStage: ls.periodLabel.en,
            type: evType,
            teamSide: side,
            title: { en: eventLabelEn, ta: eventLabelTa },
            description: {
              en: `${fix.title.en} live update`,
              ta: `${fix.title.ta} நேரலைப் புதுப்பிப்பு`,
            },
            timestamp: new Date().toISOString(),
          };

          return {
            ...fix,
            status,
            liveScore: ls,
            events: [newEvent, ...fix.events],
          };
        });

        return {
          ...prev,
          fixtures: nextFixtures,
          auditLogs: addAudit(
            prev,
            { en: eventLabelEn, ta: eventLabelTa },
            fixtureId
          ),
        };
      });

      showToast({
        title: locale === "ta" ? eventLabelTa : eventLabelEn,
        variant: "success",
      });
    },
    [addAudit, locale, showToast]
  );

  const submitReport = useCallback(
    (report: Omit<ReportItem, "id" | "status" | "createdAt">) => {
      setWorkspace((prev) => ({
        ...prev,
        reports: [
          {
            ...report,
            id: `rep-${Date.now()}`,
            status: "open",
            createdAt: new Date().toISOString(),
          },
          ...prev.reports,
        ],
      }));
      showToast({ title: translate(locale, "common.report"), variant: "info" });
    },
    [locale, showToast]
  );

  const resolveReport = useCallback(
    (reportId: string, status: "resolved" | "dismissed", rejectFixture = false) => {
      setWorkspace((prev) => {
        const rep = prev.reports.find((r) => r.id === reportId);
        return {
          ...prev,
          reports: prev.reports.map((r) =>
            r.id === reportId ? { ...r, status } : r
          ),
          fixtures:
            rejectFixture && rep
              ? prev.fixtures.map((f) =>
                  f.id === rep.fixtureId
                    ? { ...f, approved: false, status: "rejected" }
                    : f
                )
              : prev.fixtures,
          auditLogs: addAudit(
            prev,
            {
              en: `Marked report ${status}`,
              ta: `புகார் ${status} எனக் குறிக்கப்பட்டது`,
            },
            reportId
          ),
        };
      });
      showToast({ title: translate(locale, "admin.reports"), variant: "success" });
    },
    [addAudit, locale, showToast]
  );

  const askConfirm = useCallback((options: ConfirmOptions) => {
    setConfirmDialog(options);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const requestLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationStatus("denied");
      showToast({ title: translate(locale, "common.locationDenied"), variant: "error" });
      return;
    }
    setLocationStatus("requesting");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationStatus("granted");
        showToast({ title: translate(locale, "common.nearMe"), variant: "success" });
      },
      () => {
        setLocationStatus("denied");
        showToast({ title: translate(locale, "common.locationDenied"), variant: "error" });
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }
    );
  }, [locale, showToast]);

  const clearLocation = useCallback(() => {
    setUserLocation(null);
    setLocationStatus("idle");
  }, []);

  const setManualDistrict = useCallback((districtId: string | null) => {
    setWorkspace((prev) => ({ ...prev, manualDistrict: districtId }));
  }, []);

  const setSelectedRadiusKm = useCallback((km: number) => {
    setWorkspace((prev) => ({ ...prev, selectedRadiusKm: km }));
  }, []);

  const togglePostReaction = useCallback(
    (postId: string, kind: "support" | "interested" | "attending") => {
      let nowActive = false;
      setWorkspace((prev) => {
        const key =
          kind === "support"
            ? "supportedPostIds"
            : kind === "interested"
            ? "interestedPostIds"
            : "attendingPostIds";
        const countKey =
          kind === "support"
            ? "supportCount"
            : kind === "interested"
            ? "interestedCount"
            : "attendingCount";
        const existing = prev[key];
        const has = existing.includes(postId);
        nowActive = !has;
        const nextIds = has
          ? existing.filter((id) => id !== postId)
          : [postId, ...existing];
        const nextPosts = prev.posts.map((p) =>
          p.id === postId
            ? { ...p, [countKey]: Math.max(0, p[countKey] + (has ? -1 : 1)) }
            : p
        );
        // When marking interested on a match post, auto-save linked fixture or post + reminder
        let nextSavedFixtures = prev.savedFixtureIds;
        const targetPost = prev.posts.find((p) => p.id === postId);
        if (kind === "interested" && !has && targetPost?.fixtureId) {
          if (!nextSavedFixtures.includes(targetPost.fixtureId)) {
            nextSavedFixtures = [targetPost.fixtureId, ...nextSavedFixtures];
          }
        }
        return {
          ...prev,
          [key]: nextIds,
          posts: nextPosts,
          savedFixtureIds: nextSavedFixtures,
        };
      });
      const labelKey =
        kind === "support"
          ? nowActive
            ? "social.supporting"
            : "social.support"
          : kind === "interested"
          ? "social.imInterested"
          : "social.attending";
      showToast({ title: translate(locale, labelKey), variant: "success" });
    },
    [locale, showToast]
  );

  const joinPostAsPlayer = useCallback(
    (postId: string) => {
      let joined = false;
      setWorkspace((prev) => {
        if (prev.joinedPlayerPostIds.includes(postId)) return prev;
        joined = true;
        return {
          ...prev,
          joinedPlayerPostIds: [postId, ...prev.joinedPlayerPostIds],
          posts: prev.posts.map((p) =>
            p.id === postId && typeof p.slotsRemaining === "number"
              ? { ...p, slotsRemaining: Math.max(0, p.slotsRemaining - 1) }
              : p
          ),
        };
      });
      if (joined) {
        showToast({ title: translate(locale, "social.joinedAsPlayer"), variant: "success" });
      }
    },
    [locale, showToast]
  );

  const toggleSavePost = useCallback(
    (postId: string) => {
      const wasSaved = workspace.savedPostIds.includes(postId);
      setWorkspace((prev) => ({
        ...prev,
        savedPostIds: wasSaved
          ? prev.savedPostIds.filter((id) => id !== postId)
          : [postId, ...prev.savedPostIds],
      }));
      showToast({
        title: translate(
          locale,
          wasSaved ? "fixtures.fixtureUnsaved" : "fixtures.fixtureSaved"
        ),
        variant: "success",
        undoLabel: translate(locale, "common.undo"),
        onUndo: () => {
          setWorkspace((prev) => ({
            ...prev,
            savedPostIds: wasSaved
              ? [postId, ...prev.savedPostIds]
              : prev.savedPostIds.filter((id) => id !== postId),
          }));
        },
      });
    },
    [workspace.savedPostIds, locale, showToast]
  );

  const hidePost = useCallback(
    (postId: string) => {
      setWorkspace((prev) => ({
        ...prev,
        hiddenPostIds: prev.hiddenPostIds.includes(postId)
          ? prev.hiddenPostIds
          : [...prev.hiddenPostIds, postId],
      }));
      showToast({
        title: translate(locale, "social.hidePost"),
        variant: "info",
        undoLabel: translate(locale, "common.undo"),
        onUndo: () => {
          setWorkspace((prev) => ({
            ...prev,
            hiddenPostIds: prev.hiddenPostIds.filter((id) => id !== postId),
          }));
        },
      });
    },
    [locale, showToast]
  );

  const toggleFollowOrganizer = useCallback(
    (organizerId: string) => {
      const was = workspace.followedOrganizerIds.includes(organizerId);
      setWorkspace((prev) => ({
        ...prev,
        followedOrganizerIds: was
          ? prev.followedOrganizerIds.filter((id) => id !== organizerId)
          : [organizerId, ...prev.followedOrganizerIds],
      }));
      showToast({
        title: translate(
          locale,
          was ? "social.followOrganizer" : "social.followingOrganizer"
        ),
        variant: "success",
      });
    },
    [workspace.followedOrganizerIds, locale, showToast]
  );

  const addPostComment = useCallback(
    (postId: string, content: string, parentCommentId?: string) => {
      const clean = content.trim();
      if (!clean) return;
      setWorkspace((prev) => {
        const actor = prev.users.find((u) => u.id === prev.currentUserId) ?? DEMO_USERS[0];
        const roleLabel =
          actor.role === "organizer"
            ? ("Organizer" as const)
            : actor.role === "team_manager"
            ? ("Team" as const)
            : ("Player" as const);
        return {
          ...prev,
          posts: prev.posts.map((p) => {
            if (p.id !== postId) return p;
            if (parentCommentId) {
              return {
                ...p,
                comments: p.comments.map((cmt) =>
                  cmt.id === parentCommentId
                    ? {
                        ...cmt,
                        replies: [
                          ...cmt.replies,
                          {
                            id: `rep-${Date.now()}`,
                            authorName: actor.name,
                            authorInitials: actor.avatarInitials,
                            authorRole: roleLabel,
                            content: { en: clean, ta: clean },
                            createdAt: new Date().toISOString(),
                          },
                        ],
                      }
                    : cmt
                ),
              };
            }
            const nextComment: PostComment = {
              id: `cmt-${Date.now()}`,
              authorName: actor.name,
              authorInitials: actor.avatarInitials,
              authorRole: roleLabel,
              content: { en: clean, ta: clean },
              createdAt: new Date().toISOString(),
              replies: [],
            };
            return {
              ...p,
              comments: [nextComment, ...p.comments],
            };
          }),
        };
      });
      showToast({ title: translate(locale, "social.comments"), variant: "success" });
    },
    [locale, showToast]
  );

  const createSocialPost = useCallback(
    (post: FeedPost) => {
      setWorkspace((prev) => {
        const actor = prev.users.find((u) => u.id === prev.currentUserId);
        const isAdminActor = canAccessAdmin(actor?.role);
        const stored: FeedPost = {
          ...post,
          approved: post.isDraft ? false : isAdminActor || post.approved,
        };
        return {
          ...prev,
          posts: [stored, ...prev.posts],
          auditLogs: addAudit(
            prev,
            {
              en: `Created social post: ${stored.title.en}`,
              ta: `புதிய பதிவு உருவாக்கப்பட்டது: ${stored.title.ta}`,
            },
            stored.id
          ),
        };
      });
      showToast({
        title: translate(
          locale,
          post.isDraft ? "common.saveDraft" : "validation.fixtureCreated"
        ),
        variant: "success",
      });
    },
    [addAudit, locale, showToast]
  );

  const approveSocialPost = useCallback(
    (postId: string, approved: boolean) => {
      setWorkspace((prev) => ({
        ...prev,
        posts: approved
          ? prev.posts.map((p) =>
              p.id === postId ? { ...p, approved: true, isDraft: false } : p
            )
          : prev.posts.filter((p) => p.id !== postId),
        auditLogs: addAudit(
          prev,
          {
            en: approved ? "Approved community post" : "Rejected community post",
            ta: approved ? "பதிவு அனுமதிக்கப்பட்டது" : "பதிவு நிராகரிக்கப்பட்டது",
          },
          postId
        ),
      }));
      showToast({
        title: translate(locale, approved ? "admin.approvedMsg" : "admin.rejectedMsg"),
        variant: approved ? "success" : "info",
      });
    },
    [addAudit, locale, showToast]
  );

  const simulateNewPostArrival = useCallback(() => {
    const newItem: FeedPost = {
      id: `post-live-${Date.now()}`,
      type: "local_event",
      authorId: "user-organizer",
      authorName: { en: "Coimbatore Running Club", ta: "கோவை ஓட்டப்பந்தய கிளப்" },
      authorInitials: "CR",
      authorRole: "Organizer",
      authorVerified: true,
      sport: "running",
      matchLevel: "local",
      districtId: workspace.manualDistrict || "coimbatore",
      venueId: "venue-nehru-coimbatore",
      title: {
        en: "Sunday 5K Sunrise Community Run — Open Check-in",
        ta: "ஞாயிறு காலை 5K சமூக ஓட்டம் — பதிவு திறந்துள்ளது",
      },
      content: {
        en: "Warm-up starts 5:45 AM near Race Course! Hydration stations at every 1.5 km.",
        ta: "காலை 5:45 மணிக்கு வார்ம்-அப் தொடங்கும்! ஒவ்வொரு 1.5 கி.மீ. தூரத்திலும் குடிநீர் வசதி.",
      },
      entryFee: { en: "Free entry", ta: "இலவச அனுமதி" },
      registrationStatus: "open",
      slotsTotal: 50,
      slotsRemaining: 14,
      supportCount: 19,
      interestedCount: 12,
      attendingCount: 28,
      comments: [],
      createdAt: new Date().toISOString(),
      approved: true,
    };
    setPendingNewPosts((prev) => [newItem, ...prev]);
  }, [workspace.manualDistrict]);

  const loadPendingNewPosts = useCallback(() => {
    if (pendingNewPosts.length === 0) return;
    setWorkspace((prev) => ({
      ...prev,
      posts: [...pendingNewPosts, ...prev.posts],
    }));
    setPendingNewPosts([]);
  }, [pendingNewPosts]);

  const unreadNotificationCount = useMemo(
    () => workspace.notifications.filter((n) => !n.read).length,
    [workspace.notifications]
  );

  const value = useMemo<ArenaContextValue>(
    () => ({
      locale,
      setLocale,
      t,
      theme,
      toggleTheme,
      demoMode: workspace.demoMode,
      setDemoMode,
      resetCounter,
      resetDemoData,
      currentUser,
      users: workspace.users,
      loginAsDemo,
      signUpDemoUser,
      logout,
      updateCurrentUser,
      deleteCurrentUserAccount,
      suspendUser,
      changeUserRole,
      fixtures: workspace.fixtures,
      teams: workspace.teams,
      tournaments: workspace.tournaments,
      venues: workspace.venues,
      districts: DISTRICTS_SEED,
      notifications: workspace.notifications,
      unreadNotificationCount,
      reminders: workspace.reminders,
      savedFixtureIds: workspace.savedFixtureIds,
      savedVenueIds: workspace.savedVenueIds,
      followedTeamIds: workspace.followedTeamIds,
      followedSportIds: workspace.followedSportIds,
      followedTournamentIds: workspace.followedTournamentIds,
      recentlyViewedIds: workspace.recentlyViewedIds,
      reports: workspace.reports,
      auditLogs: workspace.auditLogs,
      notificationPrefs: workspace.notificationPrefs,
      updateNotificationPrefs,
      toggleSaveFixture,
      toggleSaveVenue,
      toggleFollowTeam,
      toggleFollowSport,
      toggleFollowTournament,
      addReminder,
      recordRecentlyViewed,
      markNotificationRead,
      markAllNotificationsRead,
      pushNotification,
      createFixture,
      updateFixture,
      updateFixtureStatus,
      deleteFixture,
      createTournament,
      addTournamentAnnouncement,
      createTeam,
      createVenue,
      triggerLiveEvent,
      submitReport,
      resolveReport,
      toasts,
      showToast,
      dismissToast,
      confirmDialog,
      askConfirm,
      closeConfirm,
      userLocation,
      locationStatus,
      manualDistrict: workspace.manualDistrict,
      setManualDistrict,
      selectedRadiusKm: workspace.selectedRadiusKm ?? 50,
      setSelectedRadiusKm,
      requestLocation,
      clearLocation,
      isOffline,
      posts: workspace.posts ?? [],
      players: workspace.players ?? [],
      supportedPostIds: workspace.supportedPostIds ?? [],
      interestedPostIds: workspace.interestedPostIds ?? [],
      attendingPostIds: workspace.attendingPostIds ?? [],
      joinedPlayerPostIds: workspace.joinedPlayerPostIds ?? [],
      savedPostIds: workspace.savedPostIds ?? [],
      hiddenPostIds: workspace.hiddenPostIds ?? [],
      followedOrganizerIds: workspace.followedOrganizerIds ?? [],
      composerOpen,
      setComposerOpen,
      pendingNewPostsCount: pendingNewPosts.length,
      simulateNewPostArrival,
      loadPendingNewPosts,
      togglePostReaction,
      joinPostAsPlayer,
      toggleSavePost,
      hidePost,
      toggleFollowOrganizer,
      addPostComment,
      createSocialPost,
      approveSocialPost,
    }),
    [
      locale,
      setLocale,
      t,
      theme,
      toggleTheme,
      setDemoMode,
      workspace,
      resetCounter,
      resetDemoData,
      currentUser,
      loginAsDemo,
      signUpDemoUser,
      logout,
      updateCurrentUser,
      deleteCurrentUserAccount,
      suspendUser,
      changeUserRole,
      unreadNotificationCount,
      updateNotificationPrefs,
      toggleSaveFixture,
      toggleSaveVenue,
      toggleFollowTeam,
      toggleFollowSport,
      toggleFollowTournament,
      addReminder,
      recordRecentlyViewed,
      markNotificationRead,
      markAllNotificationsRead,
      pushNotification,
      createFixture,
      updateFixture,
      updateFixtureStatus,
      deleteFixture,
      createTournament,
      addTournamentAnnouncement,
      createTeam,
      createVenue,
      triggerLiveEvent,
      submitReport,
      resolveReport,
      toasts,
      showToast,
      dismissToast,
      confirmDialog,
      askConfirm,
      closeConfirm,
      userLocation,
      locationStatus,
      setManualDistrict,
      setSelectedRadiusKm,
      requestLocation,
      clearLocation,
      isOffline,
      composerOpen,
      pendingNewPosts.length,
      simulateNewPostArrival,
      loadPendingNewPosts,
      togglePostReaction,
      joinPostAsPlayer,
      toggleSavePost,
      hidePost,
      toggleFollowOrganizer,
      addPostComment,
      createSocialPost,
      approveSocialPost,
    ]
  );

  return <ArenaContext.Provider value={value}>{children}</ArenaContext.Provider>;
}

export function useArena() {
  const ctx = useContext(ArenaContext);
  if (!ctx) {
    throw new Error("useArena must be used inside ArenaProvider");
  }
  return ctx;
}
