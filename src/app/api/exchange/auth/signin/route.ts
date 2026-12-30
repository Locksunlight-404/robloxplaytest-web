import { NextResponse, type NextRequest } from "next/server";
import { setChallengeCookie, setSessionCookie } from "@/lib/exchange/cookies";
import { signInWithUsername } from "@/lib/exchange/service";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: string;
      referralCode?: string;
      universeId?: number;
      password?: string;
      useCode?: boolean;
    };
    const result = await signInWithUsername(String(body.username ?? ""), {
      referralCode: String(body.referralCode ?? ""),
      universeId: Number(body.universeId) || undefined,
      password: typeof body.password === "string" ? body.password : undefined,
      useCode: body.useCode === true,
    });
    if (result.kind === "password") {
      return NextResponse.json({
        needsPassword: true,
        robloxUsername: result.robloxUsername,
        avatarUrl: result.avatarUrl,
      });
    }
    if (result.kind === "session") {
      const res = NextResponse.json({ profile: result.profile });
      setSessionCookie(res, result.sessionToken);
      return res;
    }
    const res = NextResponse.json({
      needsCode: true,
      code: result.code,
      robloxUsername: result.robloxUsername,
      avatarUrl: result.avatarUrl,
      games: result.games,
    });
    setChallengeCookie(res, result.challengeSecret);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not sign in.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
