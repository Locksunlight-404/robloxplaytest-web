import { NextResponse, type NextRequest } from "next/server";
import { completeBioVerification, EXCHANGE_COOKIE_NAME } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { robloxUserId?: number };
    const result = await completeBioVerification(Number(body.robloxUserId));
    const res = NextResponse.json({ profile: result.profile });
    res.cookies.set({
      name: EXCHANGE_COOKIE_NAME,
      value: result.sessionToken,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 60, // 60 days
    });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Verification failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
