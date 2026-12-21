import type { FeedPost, ReportItem, UserRole } from "./arena-types";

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

interface ArenaMemoryStore {
  posts: FeedPost[];
  reports: ReportItem[];
  deletionRequests: StoredDeletionRequest[];
  contactMessages: StoredContactMessage[];
  savedByUser: Record<string, string[]>;
  serverUsers: StoredUserRecord[];
}

function createInitialStore(): ArenaMemoryStore {
  return {
    posts: [],
    reports: [],
    deletionRequests: [],
    contactMessages: [],
    savedByUser: {},
    serverUsers: [],
  };
}

let store = createInitialStore();

export function getArenaStore(): ArenaMemoryStore {
  return store;
}

export function resetArenaStore(): ArenaMemoryStore {
  store = createInitialStore();
  return store;
}
