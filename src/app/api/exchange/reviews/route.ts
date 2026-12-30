import { NextResponse, type NextRequest } from "next/server";
import { getSessionProfileRow, reviewSubmittedPlaytest } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const profile = await getSessionProfileRow(req);
    if (!profile) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      playtestId?: string;
      rating?: "helpful" | "low_effort";
      reply?: string;
    };
    const result = await reviewSubmittedPlaytest(profile, {
      playtestId: body.playtestId ?? "",
      rating: body.rating === "low_effort" ? "low_effort" : "helpful",
      reply: body.reply,
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not review report.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
