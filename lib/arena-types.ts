export type Locale = "en" | "ta";

export type LocalizedText = {
  en: string;
  ta: string;
};

export type SportId =
  | "volleyball"
  | "cricket"
  | "football"
  | "kabaddi"
  | "athletics"
  | "basketball"
  | "hockey"
  | "tennis"
  | "badminton"
  | "running"
  | "other";

export type UserRole =
  | "viewer"
  | "player"
  | "organizer"
  | "team_manager"
  | "referee"
  | "admin"
  | "super_admin";

export type MatchLevel = "local" | "district" | "state";
export type PostAuthorRole = "Organizer" | "Player";
export type PostType = "match" | "photo" | "reel";

export interface PostReply {
  id: string;
  authorName: LocalizedText;
  authorInitials: string;
  authorRole: PostAuthorRole;
  content: LocalizedText;
  createdAt: string;
}

export interface PostComment extends PostReply {
  authorId?: string;
  parentId?: string;
  liked?: boolean;
  likes?: number;
  replies: PostReply[];
}

export interface FeedPost {
  gallery?: { url: string; kind: "image" | "video"; alt?: string }[];
  alt?: string;
  publishAt?: string;
  scheduled?: boolean;
  subtitles?: string;
  coverTime?: number;
  authorAvatar?: string;
  archived?: boolean;
  tournament?: boolean;
  registrationINR?: number;
  venue?: string;
  views?: number;
  result?: { home: string; away: string; a: number; b: number };
  id: string;
  type: PostType;
  authorId: string;
  authorName: LocalizedText;
  authorInitials: string;
  authorRole: PostAuthorRole;
  authorVerified: boolean;
  sport: SportId;
  matchLevel: MatchLevel;
  districtId: string;
  venueId?: string;
  fixtureId?: string;
  title: LocalizedText;
  content: LocalizedText;
  mediaUrl?: string;
  mediaKind?: "image" | "video";
  date?: string;
  time?: string;
  entryFee?: LocalizedText;
  supportCount: number;
  comments: PostComment[];
  createdAt: string;
  approved: boolean;
  status?: "pending" | "approved" | "rejected" | "draft";
  isDraft?: boolean;
}

export interface Story {
  video?: boolean;
  highlight?: boolean;
  id: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  text?: string;
  mediaUrl?: string;
  sport?: SportId;
  createdAt: string;
  expiresAt: string;
}

export interface ArenaUser {
  id: string;
  email: string;
  name: LocalizedText;
  phone: string;
  role: UserRole;
  avatarInitials: string;
  preferredDistricts: string[];
  preferredSports: SportId[];
  suspended?: boolean;
}

export interface DistrictRecord {
  id: string;
  name: LocalizedText;
  lat: number;
  lng: number;
  aliases: string[];
}

export interface ReportItem {
  id: string;
  targetType: "fixture" | "organizer";
  fixtureId: string;
  reason: LocalizedText;
  notes: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
}
