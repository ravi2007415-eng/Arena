"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { TRANSLATIONS, type TranslationKey } from "@/lib/i18n";
import type {
  DeletionRequest,
  LanguageCode,
  Tournament,
  TournamentReport,
  TournamentStatus,
} from "@/lib/types";
import { getTodayIsoDate } from "@/lib/utils";

type ThemeMode = "light" | "dark";

interface UserLocation {
  lat: number;
  lng: number;
}

interface ModerationPatch {
  status?: TournamentStatus;
  verified_at?: string | null;
}

interface SafetyState {
  blockedPostIds: string[];
  blockedOrganizerIds: string[];
  reports: TournamentReport[];
  moderationOverrides: Record<string, ModerationPatch>;
  deletionRequests: DeletionRequest[];
}

interface AppContextValue {
  todayIso: string | null;
  origin: string;
  theme: ThemeMode;
  toggleTheme: () => void;
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: (key: TranslationKey) => string;
  savedIds: string[];
  isSaved: (id: string) => boolean;
  toggleSave: (id: string) => void;
  blockedPostIds: string[];
  blockedOrganizerIds: string[];
  blockPost: (tournamentId: string) => void;
  unblockPost: (tournamentId: string) => void;
  blockOrganizer: (organizerId: string) => void;
  unblockOrganizer: (organizerId: string) => void;
  reports: TournamentReport[];
  submitReport: (input: {
    tournament_id: string;
    tournament_title: string;
    organizer_id: string;
    organizer_name: string;
    target_type: "post" | "organizer";
    reason: string;
    notes?: string;
  }) => void;
  updateReportStatus: (
    reportId: string,
    status: "open" | "resolved" | "dismissed"
  ) => void;
  moderationOverrides: Record<string, ModerationPatch>;
  moderateTournament: (tournamentId: string, patch: ModerationPatch) => void;
  applyModeration: (tournament: Tournament) => Tournament;
  deletionRequests: DeletionRequest[];
  submitDeletionRequest: (input: {
    identifier: string;
    reason: string;
    source: "in-app" | "web";
  }) => void;
  userLocation: UserLocation | null;
  locationStatus: "idle" | "requesting" | "granted" | "denied";
  locationError: string | null;
  requestNearMe: () => void;
  clearNearMe: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const SAVED_STORAGE_KEY = "arena_saved_tournaments_v1";
const THEME_STORAGE_KEY = "arena_theme_v1";
const LANG_STORAGE_KEY = "arena_lang_v1";
const SAFETY_STORAGE_KEY = "arena_safety_state_v1";
const STORE_EVENT = "arena-local-store-change";

const EMPTY_SAVED: string[] = [];
let cachedSavedRaw: string | null = null;
let cachedSavedParsed: string[] = EMPTY_SAVED;

const DEFAULT_SAFETY: SafetyState = {
  blockedPostIds: [],
  blockedOrganizerIds: [],
  reports: [
    {
      id: "rep-sample-1",
      tournament_id: "tn-kb-trichy-2026",
      tournament_title: "Tamil Mann Mat Pro Kabaddi Meet",
      organizer_id: "org-4",
      organizer_name: "Cauvery Kabaddi Kazhagam",
      target_type: "post",
      reason: "Wrong dates, venue, or entry fee",
      notes: "Sample report for testing admin moderation.",
      status: "open",
      created_at: "2026-12-12T10:00:00Z",
    },
  ],
  moderationOverrides: {},
  deletionRequests: [],
};

let cachedSafetyRaw: string | null = null;
let cachedSafetyParsed: SafetyState = DEFAULT_SAFETY;

function notifyStoreListeners() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORE_EVENT));
  }
}

function subscribeLocalStore(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(STORE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORE_EVENT, callback);
  };
}

function getThemeSnapshot(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // Ignore restricted storage
  }
  return "dark";
}

function getThemeServerSnapshot(): ThemeMode {
  return "dark";
}

function getLangSnapshot(): LanguageCode {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (stored === "en" || stored === "ta") return stored;
  } catch {
    // Ignore restricted storage
  }
  return "en";
}

function getLangServerSnapshot(): LanguageCode {
  return "en";
}

function getSavedSnapshot(): string[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (raw === cachedSavedRaw) return cachedSavedParsed;
    cachedSavedRaw = raw;
    if (!raw) {
      cachedSavedParsed = EMPTY_SAVED;
      return cachedSavedParsed;
    }
    const parsed = JSON.parse(raw);
    cachedSavedParsed = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : EMPTY_SAVED;
    return cachedSavedParsed;
  } catch {
    return EMPTY_SAVED;
  }
}

function getSavedServerSnapshot(): string[] {
  return EMPTY_SAVED;
}

function getSafetySnapshot(): SafetyState {
  try {
    const raw = localStorage.getItem(SAFETY_STORAGE_KEY);
    if (raw === cachedSafetyRaw) return cachedSafetyParsed;
    cachedSafetyRaw = raw;
    if (!raw) {
      cachedSafetyParsed = DEFAULT_SAFETY;
      return cachedSafetyParsed;
    }
    const parsed = JSON.parse(raw) as Partial<SafetyState>;
    cachedSafetyParsed = {
      blockedPostIds: Array.isArray(parsed.blockedPostIds)
        ? parsed.blockedPostIds
        : [],
      blockedOrganizerIds: Array.isArray(parsed.blockedOrganizerIds)
        ? parsed.blockedOrganizerIds
        : [],
      reports: Array.isArray(parsed.reports)
        ? parsed.reports
        : DEFAULT_SAFETY.reports,
      moderationOverrides:
        parsed.moderationOverrides && typeof parsed.moderationOverrides === "object"
          ? parsed.moderationOverrides
          : {},
      deletionRequests: Array.isArray(parsed.deletionRequests)
        ? parsed.deletionRequests
        : [],
    };
    return cachedSafetyParsed;
  } catch {
    return DEFAULT_SAFETY;
  }
}

function getSafetyServerSnapshot(): SafetyState {
  return DEFAULT_SAFETY;
}

function writeSafetyState(updater: (prev: SafetyState) => SafetyState) {
  const next = updater(getSafetySnapshot());
  try {
    localStorage.setItem(SAFETY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  notifyStoreListeners();
}

function subscribeNoop() {
  return () => {};
}

function getTodayServerSnapshot(): string | null {
  return null;
}

function getOriginSnapshot(): string {
  return typeof window !== "undefined" ? window.location.origin : "";
}

function getOriginServerSnapshot(): string {
  return "";
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const todayIso = useSyncExternalStore(
    subscribeNoop,
    getTodayIsoDate,
    getTodayServerSnapshot
  );
  const origin = useSyncExternalStore(
    subscribeNoop,
    getOriginSnapshot,
    getOriginServerSnapshot
  );
  const theme = useSyncExternalStore(
    subscribeLocalStore,
    getThemeSnapshot,
    getThemeServerSnapshot
  );
  const lang = useSyncExternalStore(
    subscribeLocalStore,
    getLangSnapshot,
    getLangServerSnapshot
  );
  const savedIds = useSyncExternalStore(
    subscribeLocalStore,
    getSavedSnapshot,
    getSavedServerSnapshot
  );
  const safety = useSyncExternalStore(
    subscribeLocalStore,
    getSafetySnapshot,
    getSafetyServerSnapshot
  );

  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locationStatus, setLocationStatus] = useState<
    "idle" | "requesting" | "granted" | "denied"
  >("idle");
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = getThemeSnapshot() === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore
    }
    notifyStoreListeners();
  }, []);

  const setLang = useCallback((nextLang: LanguageCode) => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore
    }
    notifyStoreListeners();
  }, []);

  const t = useCallback(
    (key: TranslationKey) => TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key],
    [lang]
  );

  const isSaved = useCallback(
    (id: string) => savedIds.includes(id),
    [savedIds]
  );

  const toggleSave = useCallback((id: string) => {
    const current = getSavedSnapshot();
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [id, ...current];
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    notifyStoreListeners();
  }, []);

  const blockPost = useCallback((tournamentId: string) => {
    writeSafetyState((prev) => ({
      ...prev,
      blockedPostIds: prev.blockedPostIds.includes(tournamentId)
        ? prev.blockedPostIds
        : [tournamentId, ...prev.blockedPostIds],
    }));
  }, []);

  const unblockPost = useCallback((tournamentId: string) => {
    writeSafetyState((prev) => ({
      ...prev,
      blockedPostIds: prev.blockedPostIds.filter((id) => id !== tournamentId),
    }));
  }, []);

  const blockOrganizer = useCallback((organizerId: string) => {
    writeSafetyState((prev) => ({
      ...prev,
      blockedOrganizerIds: prev.blockedOrganizerIds.includes(organizerId)
        ? prev.blockedOrganizerIds
        : [organizerId, ...prev.blockedOrganizerIds],
    }));
  }, []);

  const unblockOrganizer = useCallback((organizerId: string) => {
    writeSafetyState((prev) => ({
      ...prev,
      blockedOrganizerIds: prev.blockedOrganizerIds.filter(
        (id) => id !== organizerId
      ),
    }));
  }, []);

  const submitReport = useCallback(
    (input: {
      tournament_id: string;
      tournament_title: string;
      organizer_id: string;
      organizer_name: string;
      target_type: "post" | "organizer";
      reason: string;
      notes?: string;
    }) => {
      writeSafetyState((prev) => ({
        ...prev,
        reports: [
          {
            id: `rep-${Date.now()}`,
            tournament_id: input.tournament_id,
            tournament_title: input.tournament_title,
            organizer_id: input.organizer_id,
            organizer_name: input.organizer_name,
            target_type: input.target_type,
            reason: input.reason,
            notes: input.notes,
            status: "open",
            created_at: new Date().toISOString(),
          },
          ...prev.reports,
        ],
      }));
    },
    []
  );

  const updateReportStatus = useCallback(
    (reportId: string, status: "open" | "resolved" | "dismissed") => {
      writeSafetyState((prev) => ({
        ...prev,
        reports: prev.reports.map((rep) =>
          rep.id === reportId ? { ...rep, status } : rep
        ),
      }));
    },
    []
  );

  const moderateTournament = useCallback(
    (tournamentId: string, patch: ModerationPatch) => {
      writeSafetyState((prev) => ({
        ...prev,
        moderationOverrides: {
          ...prev.moderationOverrides,
          [tournamentId]: {
            ...prev.moderationOverrides[tournamentId],
            ...patch,
          },
        },
      }));
    },
    []
  );

  const applyModeration = useCallback(
    (tournament: Tournament): Tournament => {
      const override = safety.moderationOverrides[tournament.id];
      if (!override) return tournament;
      return {
        ...tournament,
        status: override.status ?? tournament.status,
        verified_at:
          override.verified_at !== undefined
            ? override.verified_at
            : tournament.verified_at,
      };
    },
    [safety.moderationOverrides]
  );

  const submitDeletionRequest = useCallback(
    (input: {
      identifier: string;
      reason: string;
      source: "in-app" | "web";
    }) => {
      writeSafetyState((prev) => ({
        ...prev,
        deletionRequests: [
          {
            id: `del-${Date.now()}`,
            identifier: input.identifier,
            reason: input.reason,
            source: input.source,
            created_at: new Date().toISOString(),
          },
          ...prev.deletionRequests,
        ],
      }));
    },
    []
  );

  const requestNearMe = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationStatus("denied");
      setLocationError("Location is not supported by this browser.");
      return;
    }

    setLocationStatus("requesting");
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocationStatus("granted");
      },
      (err) => {
        setLocationStatus("denied");
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError("Location permission denied. Showing all districts.");
        } else {
          setLocationError("Could not detect your location right now.");
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }, []);

  const clearNearMe = useCallback(() => {
    setUserLocation(null);
    setLocationStatus("idle");
    setLocationError(null);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      todayIso,
      origin,
      theme,
      toggleTheme,
      lang,
      setLang,
      t,
      savedIds,
      isSaved,
      toggleSave,
      blockedPostIds: safety.blockedPostIds,
      blockedOrganizerIds: safety.blockedOrganizerIds,
      blockPost,
      unblockPost,
      blockOrganizer,
      unblockOrganizer,
      reports: safety.reports,
      submitReport,
      updateReportStatus,
      moderationOverrides: safety.moderationOverrides,
      moderateTournament,
      applyModeration,
      deletionRequests: safety.deletionRequests,
      submitDeletionRequest,
      userLocation,
      locationStatus,
      locationError,
      requestNearMe,
      clearNearMe,
    }),
    [
      todayIso,
      origin,
      theme,
      toggleTheme,
      lang,
      setLang,
      t,
      savedIds,
      isSaved,
      toggleSave,
      safety,
      blockPost,
      unblockPost,
      blockOrganizer,
      unblockOrganizer,
      submitReport,
      updateReportStatus,
      moderateTournament,
      applyModeration,
      submitDeletionRequest,
      userLocation,
      locationStatus,
      locationError,
      requestNearMe,
      clearNearMe,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProviders");
  }
  return ctx;
}
