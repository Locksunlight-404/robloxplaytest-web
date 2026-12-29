import { NextResponse } from "next/server";
import { normalizeHandle } from "@/lib/online/commands";
import { createHostSupabase } from "@/lib/online/supabase";

export async function POST(request: Request) {
  try {
    const hostSecret = (request.headers.get("x-room-host-secret") ?? "").trim();
    if (!hostSecret) {
      return NextResponse.json({ error: "Missing room host secret." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { username?: string };
    const username = normalizeHandle(typeof body.username === "string" ? body.username : "");
    if (!username) {
      return NextResponse.json({ error: "Please enter a TikTok @username." }, { status: 400 });
    }

    const sb = createHostSupabase(hostSecret);
    const { data: room, error: roomErr } = await sb
      .from("rooms")
      .select("id")
      .limit(1)
      .maybeSingle();

    if (roomErr || !room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    const accountId = (process.env.EULER_ACCOUNT_ID ?? "").trim();
    const apiKey = (process.env.EULER_API_KEY ?? "").trim();
    if (!accountId || !apiKey) {
      return NextResponse.json(
        { error: "EulerStream credentials are not configured on the server." },
        { status: 503 },
      );
    }

    const eulerRes = await fetch(`https://api.eulerstream.com/accounts/${encodeURIComponent(accountId)}/jwt/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        metadata: { version: "v2", expireAfter: 60 },
        api: { enabled: false },
        websockets: {
          enabled: true,
          config: {
            allowedChannels: { tiktok: [username] },
            maxWebSockets: 1,
          },
        },
      }),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });

    const data = (await eulerRes.json().catch(() => ({}))) as {
      token?: string;
      message?: string;
    };

    if (!eulerRes.ok || !data.token) {
      const errMsg = data.message || `EulerStream returned HTTP ${eulerRes.status}`;
      await sb.from("euler_usage_logs").insert({
        room_id: room.id,
        channel: username,
        status: "error",
        error_message: errMsg.slice(0, 240),
      });
      return NextResponse.json({ error: errMsg }, { status: eulerRes.status === 429 ? 429 : 502 });
    }

    await sb.from("euler_usage_logs").insert({
      room_id: room.id,
      channel: username,
      status: "ok",
    });

    const wsUrl = `wss://ws.eulerstream.com?uniqueId=${encodeURIComponent(username)}&jwtKey=${encodeURIComponent(data.token)}`;

    return NextResponse.json(
      {
        username,
        wsUrl,
        expiresInSec: 60,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to mint TikTok LIVE token.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
