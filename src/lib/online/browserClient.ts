"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { IncomingGift, SoundCue, Submitter } from "./types";

let browserSb: SupabaseClient | null = null;

export function getBrowserSupabase(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (browserSb) return browserSb;
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").trim();
  if (!url || !key) return null;
  browserSb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return browserSb;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.style.pointerEvents = "none";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

let audioCtx: AudioContext | null = null;

function ensureAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = "sine",
  gainVal = 0.06,
  delay = 0,
): void {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSoundCue(cue: SoundCue | "tick", enabled: boolean): void {
  if (!enabled) return;
  if (cue === "enqueue") {
    playTone(540, 0.09, "triangle", 0.05);
  } else if (cue === "timer_start") {
    playTone(440, 0.08, "sine", 0.04);
    playTone(554, 0.09, "sine", 0.04, 0.07);
  } else if (cue === "confirm") {
    playTone(523.25, 0.12, "triangle", 0.07, 0);
    playTone(659.25, 0.14, "triangle", 0.07, 0.08);
    playTone(783.99, 0.22, "triangle", 0.08, 0.16);
  } else if (cue === "timeout") {
    playTone(280, 0.18, "sawtooth", 0.04, 0);
    playTone(210, 0.28, "sawtooth", 0.04, 0.14);
  } else if (cue === "tick") {
    playTone(880, 0.05, "sine", 0.035, 0);
  } else if (cue === "gift") {
    playTone(587.33, 0.09, "triangle", 0.06, 0);
    playTone(739.99, 0.09, "triangle", 0.06, 0.07);
    playTone(880, 0.11, "triangle", 0.065, 0.14);
    playTone(1174.66, 0.2, "triangle", 0.07, 0.22);
  }
}

export type ParsedEulerEvent =
  | { kind: "chat"; sender: Submitter; text: string }
  | { kind: "gift"; gift: IncomingGift }
  | { kind: "viewers"; viewerCount: number }
  | { kind: "stream_end" };

type AnyRecord = Record<string, unknown>;

function extractUser(rawUser: unknown): Submitter {
  const u = (rawUser && typeof rawUser === "object" ? rawUser : {}) as AnyRecord;
  const displayId = String(u.uniqueId ?? u.displayId ?? u.username ?? "").trim();
  const nickname = String(u.nickname ?? displayId ?? "viewer").trim() || "viewer";
  const userId = String(u.userId ?? u.id ?? "").trim();
  const avatarThumb = u.avatarThumb as AnyRecord | undefined;
  const urlList = (avatarThumb?.urlList ?? avatarThumb?.url_list) as string[] | undefined;
  const avatarUrl = Array.isArray(urlList) && typeof urlList[0] === "string" ? urlList[0] : undefined;

  return {
    userId,
    uniqueId: displayId || nickname.replace(/\s+/g, "_").toLowerCase(),
    nickname,
    ...(avatarUrl ? { avatarUrl } : {}),
  };
}

export function parseEulerWsFrame(raw: string): ParsedEulerEvent[] {
  const events: ParsedEulerEvent[] = [];
  let frame: AnyRecord;
  try {
    frame = JSON.parse(raw) as AnyRecord;
  } catch {
    return events;
  }

  const messages = Array.isArray(frame.messages)
    ? (frame.messages as AnyRecord[])
    : frame.type
      ? [frame]
      : [];

  for (const msg of messages) {
    const type = String(msg.type ?? "");
    const data = ((msg.data && typeof msg.data === "object" ? msg.data : msg) ?? {}) as AnyRecord;

    if (type === "WebcastChatMessage" || type === "chat") {
      const text = String(data.comment ?? data.content ?? "").trim();
      if (!text) continue;
      events.push({ kind: "chat", sender: extractUser(data.user), text });
    } else if (type === "WebcastGiftMessage" || type === "gift") {
      const giftObj = (data.gift && typeof data.gift === "object" ? data.gift : {}) as AnyRecord;
      const extObj = (data.extendedGiftInfo && typeof data.extendedGiftInfo === "object"
        ? data.extendedGiftInfo
        : {}) as AnyRecord;

      const giftType = Number(giftObj.type ?? data.giftType ?? extObj.type ?? 0);
      const isStreakable = giftType === 1 || Boolean(giftObj.combo);
      const repeatEnd = Boolean(data.repeatEnd);
      if (isStreakable && !repeatEnd) continue;

      const giftName = String(
        giftObj.name ?? giftObj.giftName ?? data.giftName ?? extObj.name ?? "TikTok Gift",
      ).trim() || "TikTok Gift";
      const rawUnit = Number(giftObj.diamondCount ?? data.diamondCount ?? extObj.diamond_count ?? 1);
      const unitDiamonds = Number.isFinite(rawUnit) && rawUnit > 0 ? Math.round(rawUnit) : 1;
      const rawCount = Number(data.repeatCount ?? data.comboCount ?? 1);
      const giftCount = Number.isFinite(rawCount) && rawCount > 0 ? Math.round(rawCount) : 1;
      const totalDiamonds = unitDiamonds * giftCount;

      events.push({
        kind: "gift",
        gift: {
          sender: extractUser(data.user),
          giftName,
          giftCount,
          unitDiamonds,
          totalDiamonds,
        },
      });
    } else if (type === "WebcastRoomUserSeqMessage" || type === "roomUser") {
      const count = Number(data.viewerCount ?? data.total ?? -1);
      if (Number.isFinite(count) && count >= 0) {
        events.push({ kind: "viewers", viewerCount: count });
      }
    } else if (type === "WebcastControlMessage" || type === "streamEnd") {
      const action = Number(data.action ?? 0);
      if (type === "streamEnd" || action === 3 || action === 4) {
        events.push({ kind: "stream_end" });
      }
    }
  }

  return events;
}
