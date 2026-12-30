import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie } from "@/lib/exchange/cookies";
import { endSession, EXCHANGE_COOKIE_NAME } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  try {
    await endSession(req.cookies.get(EXCHANGE_COOKIE_NAME)?.value);
  } catch {
    // The cookie is cleared either way.
  }
  return res;
}
