import { NextResponse, type NextRequest } from "next/server";
import { EXCHANGE_COOKIE_NAME, signInWithRobloxPasscode } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: string;
      passcode?: string;
      referralCode?: string;
    };
    const result = await signInWithRobloxPasscode(
      body.username ?? "",
      body.passcode ?? "",
      body.referralCode,
    );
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
    const message = err instanceof Error ? err.message : "Could not sign in.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
