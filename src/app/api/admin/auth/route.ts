import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  getExpectedSessionCookieValue,
  isAdminAuthenticated,
  verifyAdminPassword,
} from "@/lib/online/adminAuth";

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({ authenticated }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { secret?: string };
  const input = typeof body.secret === "string" ? body.secret : "";

  if (!verifyAdminPassword(input)) {
    return NextResponse.json({ error: "Invalid admin key." }, { status: 401 });
  }

  const cookieVal = getExpectedSessionCookieValue();
  if (!cookieVal) {
    return NextResponse.json({ error: "ADMIN_SECRET is not configured." }, { status: 503 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, cookieVal, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
