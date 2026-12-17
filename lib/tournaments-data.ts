import { connection } from "next/server";
import { isMongoConfigured } from "./mongodb";
import { SAMPLE_TOURNAMENTS } from "./sample-data";
import type { Tournament } from "./types";

export async function fetchUpcomingTournaments(): Promise<{
  tournaments: Tournament[];
  source: "mongodb" | "sample";
  note?: string;
}> {
  await connection();
  const configured = isMongoConfigured();
  return {
    tournaments: SAMPLE_TOURNAMENTS,
    source: "sample",
    note: configured
      ? "MONGODB_URI detected; awaiting MongoDB collection setup."
      : "Waiting for MongoDB connection string in .env.local (Demo Mode active).",
  };
}

export async function fetchTournamentById(id: string): Promise<{
  tournament: Tournament | null;
  source: "mongodb" | "sample";
}> {
  await connection();
  const fallback = SAMPLE_TOURNAMENTS.find((item) => item.id === id) ?? null;
  return { tournament: fallback, source: "sample" };
}
