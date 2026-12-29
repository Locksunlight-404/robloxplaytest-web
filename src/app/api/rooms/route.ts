import { NextResponse } from "next/server";
import { createRoom } from "@/lib/online/roomService";

export async function POST() {
  try {
    const created = await createRoom();
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create room.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
