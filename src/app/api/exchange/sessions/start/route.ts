import { NextResponse, type NextRequest } from "next/server";
import { getSessionProfileRow, startPlaytestSession } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const profile = await getSessionProfileRow(req);
    if (!profile) {
      return NextResponse.json(
        { error: "Verify your Roblox account first to start a playtest session." },
        { status: 401 },
      );
    }
    const body = (await req.json().catch(() => ({}))) as { gameId?: string };
    const session = await startPlaytestSession(profile, body.gameId ?? "");
    return NextResponse.json({ session });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not start playtest.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
