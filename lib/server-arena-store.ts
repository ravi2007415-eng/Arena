import {
  DISTRICTS_SEED,
  FIXTURES_SEED,
  INITIAL_AUDIT_LOGS,
  NOTIFICATIONS_SEED,
  PLAYERS_SEED,
  POSTS_SEED,
  TEAMS_SEED,
  TOURNAMENTS_SEED,
  VENUES_SEED,
} from "./arena-seed";
import type {
  ArenaTournament,
  AuditLogItem,
  FeedPost,
  Fixture,
  NotificationItem,
  PlayerListing,
  ReportItem,
  Team,
  UserRole,
  Venue,
} from "./arena-types";

export interface StoredUserRecord {
  id: string;
  email: string;
  displayName: string;
  phone: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
}

export interface StoredDeletionRequest {
  id: string;
  identifier: string;
  reason: string;
  source: "web" | "in-app";
  status: "pending" | "completed";
  createdAt: string;
}

export interface StoredContactMessage {
  id: string;
  name: string;
  contact: string;
  topic: string;
  message: string;
  createdAt: string;
}

export interface StoredBlockRecord {
  id: string;
  userId: string;
  targetType: "post" | "tournament" | "organizer";
  targetId: string;
  createdAt: string;
}

interface ArenaMemoryStore {
  fixtures: Fixture[];
  posts: FeedPost[];
  players: PlayerListing[];
  teams: Team[];
  tournaments: ArenaTournament[];
  venues: Venue[];
  notifications: NotificationItem[];
  auditLogs: AuditLogItem[];
  reports: ReportItem[];
  deletionRequests: StoredDeletionRequest[];
  contactMessages: StoredContactMessage[];
  savedByUser: Record<string, string[]>;
  blocks: StoredBlockRecord[];
  serverUsers: StoredUserRecord[];
}

function createInitialStore(): ArenaMemoryStore {
  return {
    fixtures: structuredClone(FIXTURES_SEED),
    posts: structuredClone(POSTS_SEED),
    players: structuredClone(PLAYERS_SEED),
    teams: structuredClone(TEAMS_SEED),
    tournaments: structuredClone(TOURNAMENTS_SEED),
    venues: structuredClone(VENUES_SEED),
    notifications: structuredClone(NOTIFICATIONS_SEED),
    auditLogs: structuredClone(INITIAL_AUDIT_LOGS),
    reports: [],
    deletionRequests: [],
    contactMessages: [],
    savedByUser: {},
    blocks: [],
    serverUsers: [],
  };
}

let store: ArenaMemoryStore = createInitialStore();

export function getArenaStore(): ArenaMemoryStore {
  return store;
}

export function resetArenaStore(): ArenaMemoryStore {
  store = createInitialStore();
  return store;
}

export { DISTRICTS_SEED };
