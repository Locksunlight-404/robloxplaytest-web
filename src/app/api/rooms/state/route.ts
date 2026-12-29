import { NextResponse } from "next/server";
import { getRoomSnapshotByHost, getRoomSnapshotByPublicId } from "@/lib/online/roomService";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const hostSecret = (request.headers.get("x-room-host-secret") ?? "").trim();
    const publicId = (url.searchParams.get("publicId") ?? "").trim();

    if (hostSecret) {
      const snapshot = await getRoomSnapshotByHost(hostSecret);
      if (!snapshot) {
        return NextResponse.json({ error: "Room not found." }, { status: 404 });
      }
      return NextResponse.json({ state: snapshot }, { headers: { "Cache-Control": "no-store" } });
    }

    if (publicId) {
      const snapshot = await getRoomSnapshotByPublicId(publicId);
      if (!snapshot) {
        return NextResponse.json({ error: "Overlay room not found." }, { status: 404 });
      }
      return NextResponse.json({ state: snapshot }, { headers: { "Cache-Control": "no-store" } });
    }

    return NextResponse.json({ error: "Missing host secret or publicId." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load room state.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
