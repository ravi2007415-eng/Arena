import { connection, NextResponse } from "next/server";
import { getDatabaseStatus } from "@/lib/mongodb";

export async function GET() {
  await connection();
  const dbStatus = await getDatabaseStatus();
  const ready = dbStatus.ready;

  return NextResponse.json(
    {
      status: ready ? "ok" : "not_ready",
      app: "arena",
      databaseProvider: dbStatus.provider,
      mongoConfigured: dbStatus.configured,
      driverInstalled: dbStatus.driverInstalled,
      databaseConnected: dbStatus.connected,
      identifierIndexesReady: dbStatus.identifierIndexesReady,
      databaseReady: ready,
      message: dbStatus.message,
    },
    { status: ready ? 200 : 503 }
  );
}
