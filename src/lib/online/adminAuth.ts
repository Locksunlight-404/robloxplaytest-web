import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "rp_admin_session";

function getAdminSecret(): string {
  return (process.env.ADMIN_SECRET ?? "").trim();
}

function signSessionToken(secret: string): string {
  return crypto.createHmac("sha256", secret).update("robloxplaytest-admin-v1").digest("hex");
}

export function verifyAdminPassword(input: string): boolean {
  const secret = getAdminSecret();
  if (!secret || !input) return false;
  const a = Buffer.from(input.trim(), "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getExpectedSessionCookieValue(): string | null {
  const secret = getAdminSecret();
  if (!secret) return null;
  return signSessionToken(secret);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const expected = getExpectedSessionCookieValue();
  if (!expected) return false;
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value ?? "";
  if (!token) return false;
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
