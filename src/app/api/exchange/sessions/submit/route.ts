import { NextResponse, type NextRequest } from "next/server";
import { getSessionProfileRow, submitPlaytestReport } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const profile = await getSessionProfileRow(req);
    if (!profile) {
      return NextResponse.json({ error: "Please sign in with your Roblox account." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      sessionId?: string;
      screenshotDataUrl?: string;
      hookNote?: string;
      fixNote?: string;
    };
    const result = await submitPlaytestReport(profile, {
      sessionId: String(body.sessionId ?? ""),
      screenshotDataUrl: String(body.screenshotDataUrl ?? ""),
      hookNote: String(body.hookNote ?? ""),
      fixNote: String(body.fixNote ?? ""),
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not submit playtest report.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
