import { NextResponse, type NextRequest } from "next/server";
import { addOrTopUpExchangeGame, getSessionProfileRow } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const profile = await getSessionProfileRow(req);
    if (!profile) {
      return NextResponse.json({ error: "Please verify your Roblox account first." }, { status: 401 });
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
    const result = await addOrTopUpExchangeGame(profile, {
      action: body.action === "topup" ? "topup" : "create",
      gameId: body.gameId,
      robloxInput: body.robloxInput,
      genre: body.genre,
      pitch: body.pitch,
      focusPrompt: body.focusPrompt,
      ownerCheckQuestion: body.ownerCheckQuestion,
      slots: body.slots,
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save game listing.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
