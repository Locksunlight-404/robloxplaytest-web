import { NextResponse } from "next/server";

// Retired: codes now come from /auth/signin and /games. Kept for tabs opened before this change.
export async function POST() {
  return NextResponse.json({ error: "Please refresh the page and try again." }, { status: 410 });
}
