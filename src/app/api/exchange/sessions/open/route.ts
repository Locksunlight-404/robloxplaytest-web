import { NextResponse, type NextRequest } from "next/server";
import { getSessionProfileRow, openPlaytestGame } from "@/lib/exchange/service";

/** Starts the 8 minute clock. */
export async function POST(req: NextRequest) {
  try {
    const profile = await getSessionProfileRow(req);
    if (!profile) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { sessionId?: string };
    return NextResponse.json(await openPlaytestGame(profile, body.sessionId ?? ""));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not start the timer.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
