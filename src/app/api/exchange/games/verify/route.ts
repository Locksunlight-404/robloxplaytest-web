import { NextResponse, type NextRequest } from "next/server";
import { clearChallengeCookie } from "@/lib/exchange/cookies";
import {
  CHALLENGE_COOKIE_NAME,
  completeGameListing,
  getSessionProfileRow,
} from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const profile = await getSessionProfileRow(req);
    if (!profile) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }
    const result = await completeGameListing(profile, req.cookies.get(CHALLENGE_COOKIE_NAME)?.value);
    const res = NextResponse.json(result);
    clearChallengeCookie(res);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not verify your game.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
