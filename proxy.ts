import { NextResponse, type NextRequest } from "next/server";

// A bounded, per-instance first line of defence. Durable quotas protect expensive writes.
const windows = new Map<string, { expires: number; count: number }>();
export function proxy(request: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return NextResponse.next();
  const origin = request.headers.get("origin");
  const deny = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });
  if (origin && origin !== request.nextUrl.origin && origin !== `https://${request.headers.get("host")}` &&
      origin !== `http://${request.headers.get("host")}`) return deny(403, "Cross-site write denied.");
  const multipart = request.headers.get("content-type")?.startsWith("multipart/form-data");
  if (Number(request.headers.get("content-length")) > (multipart ? 4227072 : 32768)) return deny(413, "Request too large.");
  const path = request.nextUrl.pathname;
  const sensitive = /^\/api\/(auth\/(login|register)|account(?:\/|$)|contact|reports)/.test(path);
  const key = `${request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local"}:${sensitive ? path : "write"}`;
  const now = Date.now();
  let entry = windows.get(key);
  if (!entry || entry.expires <= now) {
    if (windows.size >= 10000) {
      for (const [k, v] of windows) if (v.expires <= now) windows.delete(k);
      if (windows.size >= 10000) return deny(429, "Try later.");
    }
    entry = { expires: now + 60000, count: 0 };
    windows.set(key, entry);
  }
  if (++entry.count > (sensitive ? 12 : 150)) return deny(429, "Too many requests. Wait a minute.");
  return NextResponse.next();
}
export const config = { matcher: "/api/:path*" };
