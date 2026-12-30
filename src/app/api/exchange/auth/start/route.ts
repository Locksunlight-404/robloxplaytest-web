import { NextResponse, type NextRequest } from "next/server";
import { startBioVerification } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: string;
      referralCode?: string;
    };
    const result = await startBioVerification(body.username ?? "", body.referralCode);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not start verification.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
