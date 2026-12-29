import type { Submitter } from "./types";

export function normalizeHandle(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export function normalizeCommandPrefix(value: string, fallback: string): string {
  const cleaned = value.trim().split(/\s+/)[0] ?? "";
  return cleaned.length > 0 ? cleaned : fallback;
}

export function parsePlayCommand(text: string, playCommand = "!play"): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const cmd = normalizeCommandPrefix(playCommand, "!play").toLowerCase();
  const lower = trimmed.toLowerCase();
  if (!lower.startsWith(cmd)) return null;

  const after = trimmed.slice(cmd.length);
  if (after.length === 0 || !/^\s/.test(after)) return null;

  const query = after.trim().replace(/\s+/g, " ");
  return query.length > 0 ? query.slice(0, 140) : null;
}

export function isHereCommand(text: string, hereCommand = "!here"): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const cmd = normalizeCommandPrefix(hereCommand, "!here").toLowerCase();
  const lower = trimmed.toLowerCase();
  if (!lower.startsWith(cmd)) return false;

  const rest = lower.slice(cmd.length);
  if (rest.length === 0) return true;
  return /^[\s!.,?~]+/.test(rest);
}

export function isSameSubmitter(a: Submitter, b: Submitter): boolean {
  if (a.userId && b.userId) {
    return a.userId === b.userId;
  }
  const handleA = normalizeHandle(a.uniqueId);
  const handleB = normalizeHandle(b.uniqueId);
  return handleA.length > 0 && handleA === handleB;
}

export function submitterKey(s: Submitter): string {
  if (s.userId) return `uid:${s.userId}`;
  return `h:${normalizeHandle(s.uniqueId)}`;
}
