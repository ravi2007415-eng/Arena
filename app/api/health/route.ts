import { connection, NextResponse } from "next/server";
import { getDatabaseStatus } from "@/lib/mongodb";

export async function GET() {
  await connection();
  const dbStatus = await getDatabaseStatus();

  return NextResponse.json(
    {
      status: "ok",
      app: "arena",
      databaseProvider: dbStatus.provider,
      mongoConfigured: dbStatus.configured,
      driverInstalled: dbStatus.driverInstalled,
      databaseReady: dbStatus.ready,
      demoMode: dbStatus.demoMode,
      message: dbStatus.message,
    },
    { status: 200 }
  );
}
