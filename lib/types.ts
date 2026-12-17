export type SportType =
  | "Volleyball"
  | "Cricket"
  | "Football"
  | "Kabaddi"
  | "Athletics"
  | "Basketball"
  | "Badminton"
  | "Other";

export type TournamentStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled";

export type UserRole = "organizer" | "admin";

export interface Profile {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
}

export interface Tournament {
  id: string;
  organizer_id: string;
  title: string;
  sport: SportType;
  category: string;
  district: string;
  venue: string;
  map_link: string;
  start_date: string; // YYYY-MM-DD
  last_register_date: string; // YYYY-MM-DD
  entry_fee: string;
  prize: string;
  team_size: string;
  rules: string;
  age_limit: string;
  organizer_name: string;
  phone: string;
  poster_url: string;
  status: TournamentStatus;
  verified_at: string | null;
  created_at: string;
}

export interface TournamentReport {
  id: string;
  tournament_id: string;
  target_type?: "post" | "organizer";
  tournament_title?: string;
  organizer_id?: string;
  organizer_name?: string;
  reason: string;
  notes?: string;
  status?: "open" | "resolved" | "dismissed";
  created_at: string;
}

export interface DeletionRequest {
  id: string;
  identifier: string;
  reason: string;
  source: "in-app" | "web";
  status?: "pending" | "completed";
  created_at: string;
}

export type DateFilterPreset = "all" | "this_week" | "this_month" | "open_registration";

export type LanguageCode = "en" | "ta";
