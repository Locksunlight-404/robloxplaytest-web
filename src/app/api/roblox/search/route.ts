import { NextResponse } from "next/server";
import { searchRobloxGames, searchRobloxGamesPaged } from "@/lib/online/roblox";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();

  if (!q) {
    return NextResponse.json({
      matched: null,
      candidates: [],
      confidence: "none",
      page: 0,
      pageSize: 8,
      hasNext: false,
      hasPrev: false,
      sessionId: "",
    });
  }

  if (url.searchParams.has("page") || url.searchParams.has("sessionId")) {
    const page = Number(url.searchParams.get("page")) || 0;
    const pageSize = Number(url.searchParams.get("pageSize")) || 8;
    const sessionId = url.searchParams.get("sessionId") || undefined;
    const result = await searchRobloxGamesPaged(q, { page, pageSize, sessionId });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  }

  const result = await searchRobloxGames(q);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
