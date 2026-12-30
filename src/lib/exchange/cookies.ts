import type { NextResponse } from "next/server";
import {
  CHALLENGE_COOKIE_NAME,
  CHALLENGE_TTL_SEC,
  EXCHANGE_COOKIE_NAME,
  SESSION_TTL_SEC,
} from "./service";

function setCookie(res: NextResponse, name: string, value: string, maxAge: number, path: string) {
  res.cookies.set({
    name,
    value,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path,
    maxAge,
  });
}

export function setSessionCookie(res: NextResponse, token: string) {
  setCookie(res, EXCHANGE_COOKIE_NAME, token, SESSION_TTL_SEC, "/");
}

export function clearSessionCookie(res: NextResponse) {
  setCookie(res, EXCHANGE_COOKIE_NAME, "", 0, "/");
}

export function setChallengeCookie(res: NextResponse, secret: string) {
  setCookie(res, CHALLENGE_COOKIE_NAME, secret, CHALLENGE_TTL_SEC, "/api/exchange");
}

export function clearChallengeCookie(res: NextResponse) {
  setCookie(res, CHALLENGE_COOKIE_NAME, "", 0, "/api/exchange");
}
