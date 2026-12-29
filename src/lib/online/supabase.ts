import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function getSupabaseConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").trim();
  if (!url || !key) {
    throw new Error("Supabase environment variables are not configured.");
  }
  return { url, key };
}

export function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret, "utf8").digest("hex");
}

export function createHostSupabase(hostSecret: string): SupabaseClient {
  const { url, key } = getSupabaseConfig();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-room-host-secret": hostSecret } },
  });
}

export function createPublicSupabase(publicId: string): SupabaseClient {
  const { url, key } = getSupabaseConfig();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-room-public-id": publicId } },
  });
}

export function createAdminSupabase(adminSecret: string): SupabaseClient {
  const { url, key } = getSupabaseConfig();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-admin-secret": adminSecret } },
  });
}

/**
 * Broadcast a lightweight Realtime event over Supabase Realtime REST Broadcast API
 * so Dashboard, OBS Overlay, and Mobile Remote stay in instant sync with zero DB polling.
 */
export async function broadcastRoomUpdate(
  publicId: string,
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  try {
    const { url, key } = getSupabaseConfig();
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            topic: `room:${publicId}`,
            event,
            payload,
          },
        ],
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Non-fatal: clients also have fallback refresh.
  }
}
