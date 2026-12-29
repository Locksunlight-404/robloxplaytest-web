import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/online/adminAuth";
import { createAdminSupabase } from "@/lib/online/supabase";
import type { AppSettings, TikTokStatus, UsageMetrics } from "@/lib/online/types";

interface AdminRoomRow {
  id: number;
  public_id: string;
  settings: Partial<AppSettings> | null;
  usage: Partial<UsageMetrics> | null;
  tiktok_status: Partial<TikTokStatus> | null;
  created_at: string;
  updated_at: string;
}

interface AdminQueueRow {
  id: string;
  room_id: number;
  bucket: string;
  status: string;
  display_title: string;
  submitter: { uniqueId?: string } | null;
  gift_diamonds: number;
  added_at: number;
  finished_at: number | null;
}

interface AdminGiftRow {
  id: string;
  room_id: number;
  timestamp_ms: number;
  sender: { uniqueId?: string } | null;
  gift_name: string;
  gift_count: number;
  total_diamonds: number;
  game_title: string | null;
  applied: boolean;
}

interface AdminEulerRow {
  id: number;
  room_id: number | null;
  channel: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

export async function GET() {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminSecret = (process.env.ADMIN_SECRET ?? "").trim();
  const sb = createAdminSupabase(adminSecret);

  const now = Date.now();
  const oneMinAgo = new Date(now - 60 * 1000).toISOString();
  const oneHourAgo = new Date(now - 60 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();

  const [roomsRes, itemsRes, giftsRes, eulerRes] = await Promise.all([
    sb
      .from("rooms")
      .select("id, public_id, settings, usage, tiktok_status, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(200),
    sb
      .from("queue_items")
      .select("id, room_id, bucket, status, display_title, submitter, gift_diamonds, added_at, finished_at")
      .order("added_at", { ascending: false })
      .limit(500),
    sb
      .from("gift_bumps")
      .select("id, room_id, timestamp_ms, sender, gift_name, gift_count, total_diamonds, game_title, applied")
      .order("timestamp_ms", { ascending: false })
      .limit(200),
    sb
      .from("euler_usage_logs")
      .select("id, room_id, channel, status, error_message, created_at")
      .gte("created_at", oneDayAgo)
      .order("created_at", { ascending: false })
      .limit(2000),
  ]);

  if (roomsRes.error) {
    return NextResponse.json({ error: roomsRes.error.message }, { status: 500 });
  }

  const rooms = (roomsRes.data ?? []) as AdminRoomRow[];
  const items = (itemsRes.data ?? []) as AdminQueueRow[];
  const gifts = (giftsRes.data ?? []) as AdminGiftRow[];
  const eulerLogs = (eulerRes.data ?? []) as AdminEulerRow[];

  const roomMap = new Map<number, AdminRoomRow>();
  for (const r of rooms) roomMap.set(r.id, r);

  const itemsByRoom = new Map<number, { queued: number; activeTitle: string | null; activeStatus: string | null; completed: number }>();
  for (const it of items) {
    const entry = itemsByRoom.get(it.room_id) ?? { queued: 0, activeTitle: null, activeStatus: null, completed: 0 };
    if (it.bucket === "queue") entry.queued++;
    else if (it.bucket === "active") {
      entry.activeTitle = it.display_title;
      entry.activeStatus = it.status;
    } else if (it.bucket === "history" && it.status === "completed") {
      entry.completed++;
    }
    itemsByRoom.set(it.room_id, entry);
  }

  const giftsByRoom = new Map<number, { count: number; diamonds: number }>();
  let totalDiamonds = 0;
  for (const g of gifts) {
    const d = Number(g.total_diamonds) || 0;
    totalDiamonds += d;
    const entry = giftsByRoom.get(g.room_id) ?? { count: 0, diamonds: 0 };
    entry.count++;
    entry.diamonds += d;
    giftsByRoom.set(g.room_id, entry);
  }

  // Consider a room "currently live" if connected & updated within last 2 hours
  const liveCutoffMs = now - 2 * 60 * 60 * 1000;
  const enrichedRooms = rooms.map((r) => {
    const updatedMs = new Date(r.updated_at).getTime();
    const isConnected = r.tiktok_status?.state === "connected" && updatedMs >= liveCutoffMs;
    const stats = itemsByRoom.get(r.id) ?? { queued: 0, activeTitle: null, activeStatus: null, completed: 0 };
    const gStats = giftsByRoom.get(r.id) ?? { count: 0, diamonds: 0 };
    return {
      id: r.id,
      publicId: r.public_id,
      username: r.tiktok_status?.username || r.settings?.tiktokUsername || "(not set)",
      connectionState: isConnected ? "connected" : r.tiktok_status?.state || "disconnected",
      isLiveNow: isConnected,
      viewerCount: typeof r.tiktok_status?.viewerCount === "number" ? r.tiktok_status.viewerCount : null,
      giftBumpEnabled: Boolean(r.settings?.giftBumpEnabled),
      queuePaused: Boolean(r.settings?.queuePaused),
      queuedCount: stats.queued,
      activeTitle: stats.activeTitle,
      activeStatus: stats.activeStatus,
      gamesPlayed: Math.max(Number(r.usage?.gamesPlayed) || 0, stats.completed),
      giftCount: gStats.count,
      giftDiamonds: gStats.diamonds,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  const liveRoomsNow = enrichedRooms.filter((r) => r.isLiveNow);
  const activeLast24h = enrichedRooms.filter((r) => new Date(r.updatedAt).getTime() >= now - 24 * 60 * 60 * 1000);

  // EulerStream quotas (matching Community Plan limits: 60/min, 500/hr, 1500/day, 100 distinct rooms/day, 25 concurrent WS)
  const reqLastMin = eulerLogs.filter((l) => l.created_at >= oneMinAgo).length;
  const reqLastHour = eulerLogs.filter((l) => l.created_at >= oneHourAgo).length;
  const reqLastDay = eulerLogs.length;
  const distinctChannelsDay = new Set(eulerLogs.map((l) => l.channel.toLowerCase())).size;
  const eulerErrorsDay = eulerLogs.filter((l) => l.status === "error").length;

  const historyItems = items
    .filter((i) => i.bucket === "history")
    .sort((a, b) => (b.finished_at ?? b.added_at) - (a.finished_at ?? a.added_at))
    .slice(0, 60)
    .map((i) => {
      const rm = roomMap.get(i.room_id);
      return {
        id: i.id,
        roomChannel: rm?.tiktok_status?.username || rm?.settings?.tiktokUsername || rm?.public_id || "unknown",
        title: i.display_title,
        submitter: i.submitter?.uniqueId || "viewer",
        status: i.status,
        giftDiamonds: i.gift_diamonds || 0,
        finishedAt: i.finished_at ?? i.added_at,
      };
    });

  const recentGifts = gifts.slice(0, 50).map((g) => {
    const rm = roomMap.get(g.room_id);
    return {
      id: g.id,
      roomChannel: rm?.tiktok_status?.username || rm?.settings?.tiktokUsername || rm?.public_id || "unknown",
      sender: g.sender?.uniqueId || "viewer",
      giftName: g.gift_name,
      giftCount: g.gift_count,
      totalDiamonds: g.total_diamonds,
      gameTitle: g.game_title,
      applied: g.applied,
      timestamp: Number(g.timestamp_ms),
    };
  });

  const totalRows = rooms.length + items.length + gifts.length + eulerLogs.length;

  return NextResponse.json(
    {
      generatedAt: now,
      summary: {
        liveRoomsNow: liveRoomsNow.length,
        activeRooms24h: activeLast24h.length,
        totalRooms: rooms.length,
        totalQueuedNow: items.filter((i) => i.bucket === "queue").length,
        totalActiveNow: items.filter((i) => i.bucket === "active").length,
        totalGamesCompleted: items.filter((i) => i.bucket === "history" && i.status === "completed").length,
        totalGamesSkipped: items.filter((i) => i.bucket === "history" && i.status === "skipped").length,
        totalGiftBumps: gifts.length,
        totalGiftDiamonds: totalDiamonds,
      },
      quotas: {
        euler: {
          plan: "Community (Free)",
          rpm: { used: reqLastMin, limit: 60 },
          rph: { used: reqLastHour, limit: 500 },
          rpd: { used: reqLastDay, limit: 1500 },
          distinctRoomsDay: { used: distinctChannelsDay, limit: 100 },
          concurrentWs: { used: liveRoomsNow.length, limit: 25 },
          errors24h: eulerErrorsDay,
        },
        supabase: {
          plan: "Free Tier",
          estimatedRealtimeConns: { used: liveRoomsNow.length * 3, limit: 200 },
          trackedRows: totalRows,
          dbLimitMb: 500,
        },
      },
      rooms: enrichedRooms,
      history: historyItems,
      gifts: recentGifts,
      eulerLogs: eulerLogs.slice(0, 40),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
