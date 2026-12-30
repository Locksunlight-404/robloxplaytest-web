import { NextResponse, type NextRequest } from "next/server";
import {
  EXCHANGE_COOKIE_NAME,
  getSessionProfileRow,
  setAccountPassword,
} from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const profile = await getSessionProfileRow(req);
    if (!profile) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      newPassword?: string;
      currentPassword?: string;
    };
    await setAccountPassword(
      profile,
      req.cookies.get(EXCHANGE_COOKIE_NAME)?.value,
      typeof body.newPassword === "string" ? body.newPassword : "",
      typeof body.currentPassword === "string" ? body.currentPassword : undefined,
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save your password.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
