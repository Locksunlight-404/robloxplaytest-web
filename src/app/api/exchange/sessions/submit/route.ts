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
      tags?: string[];
      hookNote?: string;
      fixNote?: string;
      ownerCheckAnswer?: string;
    };
    const result = await submitPlaytestReport(profile, {
      sessionId: body.sessionId ?? "",
      screenshotDataUrl: body.screenshotDataUrl ?? "",
      tags: Array.isArray(body.tags) ? body.tags : [],
      hookNote: body.hookNote ?? "",
      fixNote: body.fixNote ?? "",
      ownerCheckAnswer: body.ownerCheckAnswer,
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not submit playtest report.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
