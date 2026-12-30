import { NextResponse, type NextRequest } from "next/server";
import { abandonPlaytestSession, getSessionProfileRow } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const profile = await getSessionProfileRow(req);
    if (!profile) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { sessionId?: string };
    await abandonPlaytestSession(profile, body.sessionId ?? "");
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not cancel session.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
