import { NextResponse } from "next/server";
import { runRoomAction, type RoomActionPayload } from "@/lib/online/roomService";

export async function POST(request: Request) {
  try {
    const hostSecret = (request.headers.get("x-room-host-secret") ?? "").trim();
    if (!hostSecret) {
      return NextResponse.json({ error: "Missing room host secret." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as RoomActionPayload | null;
    if (!body || typeof body.type !== "string") {
      return NextResponse.json({ error: "Invalid action payload." }, { status: 400 });
    }

    const res = await runRoomAction(hostSecret, body);
    return NextResponse.json(
      {
        ok: res.ok,
        result: res.result,
        promptText: res.promptText,
        queuePosition: res.queuePosition,
        state: res.snapshot,
        chatEvents: res.chatEvents,
        sound: res.sound,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Room action failed.";
    const status = message.includes("already active or in the queue")
      ? 409
      : message.includes("Room not found")
        ? 404
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
