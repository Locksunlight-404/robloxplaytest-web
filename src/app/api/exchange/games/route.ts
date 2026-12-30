import { NextResponse, type NextRequest } from "next/server";
import { setChallengeCookie } from "@/lib/exchange/cookies";
import { getSessionProfileRow, startGameListing, topUpExchangeGame } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const profile = await getSessionProfileRow(req);
    if (!profile) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      action?: "create" | "topup";
      gameId?: string;
      robloxInput?: string;
      genre?: string;
      pitch?: string;
      focusPrompt?: string;
      ownerCheckQuestion?: string;
      slots?: number;
    };
    if (body.action === "topup") {
      return NextResponse.json(await topUpExchangeGame(profile, body.gameId ?? "", body.slots));
    }
    const started = await startGameListing(profile, body);
    const res = NextResponse.json({ code: started.code });
    setChallengeCookie(res, started.challengeSecret);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save game listing.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
