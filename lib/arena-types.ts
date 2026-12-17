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

export type SportTheme = {
  id: SportId;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  gradient: string;
  icon: string;
  backgroundPattern: string;
  heroGraphic: string;
  matchGraphic: string;
  scoreLabels: string[];
  statusLabels: string[];
  motionPreset: string;
  formats: string[];
};

export type UserRole =
  | "viewer"
  | "player"
  | "organizer"
  | "referee"
  | "team_manager"
  | "admin"
  | "super_admin";

export type MatchLevel = "local" | "district" | "state";

export type PostType =
  | "match"
  | "tournament"
  | "local_event"
  | "team_update"
  | "player_available"
  | "looking_for_players"
  | "tryout"
  | "result"
  | "live_update"
  | "venue_update"
  | "training"
  | "discussion";

export type PostAuthorRole =
  | "Organizer"
  | "Team"
  | "Player"
  | "Coach"
  | "Fan";

export interface PostReply {
  id: string;
  authorName: LocalizedText;
  authorInitials: string;
  authorRole: PostAuthorRole;
  content: LocalizedText;
  createdAt: string;
}

export interface PostComment {
  id: string;
  authorName: LocalizedText;
  authorInitials: string;
  authorRole: PostAuthorRole;
  content: LocalizedText;
  createdAt: string;
  replies: PostReply[];
}

export interface FeedPost {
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
  tournamentId?: string;
  teamId?: string;
  title: LocalizedText;
  content: LocalizedText;
  mediaUrl?: string;
  date?: string;
  time?: string;
  entryFee?: LocalizedText;
  registrationStatus?: RegistrationStatus;
  registrationLink?: string;
  contactPhone?: string;
  slotsTotal?: number;
  slotsRemaining?: number;
  positionsNeeded?: LocalizedText;
  skillLevel?: LocalizedText;
  supportCount: number;
  interestedCount: number;
  attendingCount: number;
  comments: PostComment[];
  createdAt: string;
  approved: boolean;
  isDraft?: boolean;
}

export interface PlayerListing {
  id: string;
  name: LocalizedText;
  initials: string;
  sport: SportId;
  districtId: string;
  position: LocalizedText;
  skillLevel: LocalizedText;
  availability: LocalizedText;
  lookingForTeam: boolean;
  contactPhone: string;
  bio: LocalizedText;
}

export interface DemoUser {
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

export type FixtureStatus =
  | "upcoming"
  | "starting_soon"
  | "live"
  | "break"
  | "completed"
  | "postponed"
  | "cancelled"
  | "pending"
  | "rejected";

export type RegistrationStatus = "open" | "closed" | "sold_out";

export interface DistrictRecord {
  id: string;
  name: LocalizedText;
  lat: number;
  lng: number;
  aliases: string[];
}

export interface Venue {
  id: string;
  name: LocalizedText;
  address: LocalizedText;
  districtId: string;
  lat: number;
  lng: number;
  sportsSupported: SportId[];
  capacity: number;
  facilities: LocalizedText[];
  accessibility: LocalizedText;
  parking: LocalizedText;
  contactPhone: string;
  photoUrl: string;
}

export interface Player {
  id: string;
  name: LocalizedText;
  jerseyNumber: number;
  position: LocalizedText;
  statsSummary: LocalizedText;
}

export interface Team {
  id: string;
  name: LocalizedText;
  shortName: string;
  sport: SportId;
  districtId: string;
  primaryColor: string;
  secondaryColor: string;
  description: LocalizedText;
  coach: LocalizedText;
  wins: number;
  losses: number;
  draws: number;
  recentForm: ("W" | "L" | "D")[];
  contactPhone: string;
  socialHandle?: string;
  players: Player[];
}

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  lost: number;
  drawn: number;
  points: number;
  netMetric: string;
}

export interface BracketMatch {
  id: string;
  round: LocalizedText;
  homeTeamId: string;
  awayTeamId: string;
  scoreSummary: string;
  winnerTeamId?: string;
}

export interface ArenaTournament {
  id: string;
  name: LocalizedText;
  sport: SportId;
  districtId: string;
  venueId: string;
  organizerName: LocalizedText;
  organizerId: string;
  startDate: string;
  endDate: string;
  registrationStatus: RegistrationStatus;
  status: "featured" | "ongoing" | "upcoming" | "completed";
  entryFee: LocalizedText;
  prizePool: LocalizedText;
  rules: LocalizedText;
  sponsors: string[];
  announcements: LocalizedText[];
  teamIds: string[];
  standings: StandingRow[];
  bracket: BracketMatch[];
  contactPhone: string;
  bannerUrl: string;
}

export interface FixtureEvent {
  id: string;
  minuteOrStage: string;
  type:
    | "goal"
    | "wicket"
    | "boundary"
    | "point"
    | "set_won"
    | "raid"
    | "foul"
    | "card"
    | "substitution"
    | "timeout"
    | "checkpoint"
    | "status";
  teamSide: "home" | "away" | "neutral";
  title: LocalizedText;
  description: LocalizedText;
  timestamp: string;
}

export interface LiveScoreData {
  homeScore: number;
  awayScore: number;
  periodLabel: LocalizedText;
  detailLine: LocalizedText;
  // Sport-specific structured extras
  volleyballSets?: { home: number; away: number }[];
  cricketInnings?: {
    homeRuns: number;
    homeWickets: number;
    homeOvers: string;
    awayRuns: number;
    awayWickets: number;
    awayOvers: string;
    runRate: string;
    batsmen: string;
    bowler: string;
    recentBalls: string[];
  };
  footballStats?: {
    minute: number;
    homePossession: number;
    homeShots: number;
    awayShots: number;
    homeCards: number;
    awayCards: number;
  };
  kabaddiStats?: {
    raidTimerSec: number;
    homeRaidPoints: number;
    awayRaidPoints: number;
    homeTacklePoints: number;
    awayTacklePoints: number;
    homeAllOuts: number;
    awayAllOuts: number;
  };
  athleticsLanes?: {
    lane: number;
    athlete: LocalizedText;
    district: string;
    time: string;
    pb?: boolean;
  }[];
  basketballQuarters?: { q: string; home: number; away: number }[];
  lastUpdated: string;
}

export interface Fixture {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  sport: SportId;
  matchLevel?: MatchLevel;
  format: string;
  tournamentId: string;
  homeTeamId: string;
  awayTeamId: string;
  venueId: string;
  districtId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  status: FixtureStatus;
  registrationStatus: RegistrationStatus;
  entryFee: LocalizedText;
  ticketInfo: LocalizedText;
  weather: LocalizedText;
  expectedAttendance: number;
  refereeName: LocalizedText;
  refereeId: string;
  organizerId: string;
  contactPhone: string;
  posterUrl: string;
  registrationLink?: string;
  notes?: LocalizedText;
  savedCount: number;
  liveScore: LiveScoreData;
  events: FixtureEvent[];
  approved: boolean;
  isDraft?: boolean;
}

export interface NotificationItem {
  id: string;
  category: "fixtures" | "teams" | "tournaments" | "system";
  title: LocalizedText;
  body: LocalizedText;
  fixtureId?: string;
  createdAt: string;
  read: boolean;
}

export interface ReminderItem {
  id: string;
  fixtureId: string;
  remindBeforeMinutes: number;
  createdAt: string;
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

export interface AuditLogItem {
  id: string;
  actorEmail: string;
  actorRole: UserRole;
  action: LocalizedText;
  target: string;
  createdAt: string;
}

export interface NotificationPrefs {
  matchReminders: boolean;
  liveScoreAlerts: boolean;
  followedTeams: boolean;
  districtUpdates: boolean;
  weatherWarnings: boolean;
}
