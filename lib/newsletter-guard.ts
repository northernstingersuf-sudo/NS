import { isIP } from "node:net";
import { rateLimitBucketKey } from "./rate-limit-key";

export function newsletterKeys(ip: string, email: string, secret: string) {
  if (!isIP(ip)) throw new Error("Missing edge IP");
  const address = isIP(ip) === 6 ? new URL("https://[" + ip + "]").hostname : ip;
  return [
    "ip10:" + address,
    "ip24:" + address,
    "email30:" + email,
    "email24:" + email,
    "hour",
    "day",
    "alert",
  ].map((key) => rateLimitBucketKey("newsletter:v2:" + key, secret));
}

export async function verifyNewsletter(token: FormDataEntryValue | null) {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (
    !secret ||
    !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ||
    typeof token !== "string" ||
    !token.trim() ||
    token.length > 2048
  )
    return false;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return false;
    const result = await response.json();
    // Siteverify atomically consumes each token and rejects expired/replayed tokens.
    return (
      result.success === true &&
      result.action === "newsletter" &&
      ["northernstingers.store", "www.northernstingers.store"].includes(result.hostname)
    );
  } catch {
    return false;
  }
}
