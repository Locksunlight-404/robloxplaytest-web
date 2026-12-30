import { NextResponse, type NextRequest } from "next/server";
import { clearChallengeCookie, setSessionCookie } from "@/lib/exchange/cookies";
import { CHALLENGE_COOKIE_NAME, completeSignIn } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const result = await completeSignIn(req.cookies.get(CHALLENGE_COOKIE_NAME)?.value);
    const res = NextResponse.json({ profile: result.profile });
    setSessionCookie(res, result.sessionToken);
    clearChallengeCookie(res);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Verification failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
