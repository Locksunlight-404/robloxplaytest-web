import { NextResponse, type NextRequest } from "next/server";
import { getExchangeOverview, getSessionProfileRow } from "@/lib/exchange/service";

export async function GET(req: NextRequest) {
  try {
    const profileRow = await getSessionProfileRow(req);
    const genre = req.nextUrl.searchParams.get("genre") ?? undefined;
    const overview = await getExchangeOverview(profileRow, genre);
    return NextResponse.json(overview, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not load Exchange overview.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
