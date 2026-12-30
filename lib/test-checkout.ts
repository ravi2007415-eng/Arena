export function checkoutMode(request: Request) {
  const secret = process.env.STRIPE_TEST_SECRET;
  if (secret?.startsWith("sk_test_") && /^https:\/\/[a-z0-9.-]+$/i.test(process.env.ARENA_PUBLIC_ORIGIN ?? ""))
    return "stripe";
  const host = request.headers.get("host") ?? "";
  if (!secret && !process.env.VERCEL && process.env.ARENA_TEST_CHECKOUT === "1" &&
    /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(host)) return "local";
  return null;
}
