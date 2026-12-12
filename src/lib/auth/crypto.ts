/**
 * The small, security-sensitive pieces of sign-in. No database or network here,
 * so each piece is unit-tested (crypto.test.ts).
 */
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/** A long random secret for links and sessions (256 bits, URL-safe). */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * What we store instead of a link or session secret. A hash can't be turned back
 * into the secret, so a leaked table can't be used to sign in.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A 6-digit sign-in code, like "042917". */
export function newCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/**
 * What we store instead of the code. It's mixed with the server secret and tied to
 * one sign-in request, because a 6-digit code alone would be easy to guess from a hash.
 */
export function hashCode(secret: string, requestToken: string, code: string): string {
  return createHmac("sha256", secret).update(`code:${requestToken}:${code}`).digest("hex");
}

/** Compares two hashes in constant time, so timing can't leak how close a guess was. */
export function hashesMatch(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Tidies an email address, or returns null if it isn't one. Stored lowercase. */
export function normalizeEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

/** "jordan@example.com" → "j•••@example.com", to show people where their code went. */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}•••@${domain}`;
}

/** Only same-site paths like "/places/12", never "//evil.example" or "https://…". */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return "/";
  }
  return next;
}

/**
 * The part of an IP address that identifies a network rather than one device:
 * the first three numbers of an IPv4 address (a /24), or the first four groups
 * of an IPv6 address (a /64, which is usually one household or business).
 */
export function networkPrefix(ip: string | null | undefined): string {
  const address = ip?.split(",")[0]?.trim();
  if (!address) return "unknown";

  const ipv4 = address.match(/^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/i);
  if (ipv4) return `${ipv4[1]}.${ipv4[2]}.${ipv4[3]}`;

  const groups = expandIPv6(address);
  return groups ? groups.slice(0, 4).join(":") : "unknown";
}

function expandIPv6(address: string): string[] | null {
  if (!/^[0-9a-f:]+$/i.test(address) || (address.match(/::/g) ?? []).length > 1) return null;
  const [head, tail] = address.split("::");
  const left = head ? head.split(":") : [];
  const right = tail !== undefined && tail !== "" ? tail.split(":") : [];
  const missing = 8 - left.length - right.length;
  if (missing < 0 || (tail === undefined && missing !== 0)) return null;
  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.some((group) => group.length === 0 || group.length > 4)) return null;
  return groups.map((group) => group.toLowerCase().replace(/^0+(?=.)/, ""));
}

/** "2026-12-12" in UTC. Network keys change when this does. */
export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * A key for a network that is only valid for one day. The day's key is derived from
 * the server secret, so yesterday's records can't be matched to today's, and nobody
 * without the secret can work out which network a key belongs to.
 */
export function networkKey(secret: string, ip: string | null | undefined, now: Date): string {
  const dayKey = createHmac("sha256", secret).update(`network-day:${utcDay(now)}`).digest();
  return createHmac("sha256", dayKey).update(networkPrefix(ip)).digest("hex");
}

/** A key for an email address in rate-limit records, so they never hold the address itself. */
export function emailKey(secret: string, email: string): string {
  return createHmac("sha256", secret).update(`email:${email}`).digest("hex");
}
