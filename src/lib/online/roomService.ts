import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isHereCommand,
  isSameSubmitter,
  normalizeCommandPrefix,
  normalizeHandle,
  parsePlayCommand,
  submitterKey,
} from "./commands";
import {
  extractPlaceId,
  extractPlaceIdFromFollowUp,
  normalizeTitle,
  parseGameAndAuthor,
  searchRobloxGames,
} from "./roblox";
import { broadcastRoomUpdate, createHostSupabase, createPublicSupabase, hashSecret } from "./supabase";
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type ChatFeedItem,
  type DuplicateUserPolicy,
  type GiftBumpRecord,
  type IncomingGift,
  type PublicSnapshot,
  type QueueItem,
  type RobloxGameMatch,
  type SoundCue,
  type Submitter,
  type TikTokStatus,
  type UsageMetrics,
} from "./types";

const MAX_HISTORY = 100;
const MAX_GIFTS = 60;
const FEATURED_MIN_USES = 20;
const FEATURED_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

const FEATURED_GAME = {
  url: "https://www.roblox.com/games/117343815060708/Dino-Drive",
  title: "Dino Drive",
  submitter: {
    userId: "creator:locksunlight",
    uniqueId: "Locksunlight",
    nickname: "Locksunlight (Creator Pick)",
  } as Submitter,
};

interface RoomRow {
  id: number;
  public_id: string;
  settings: Partial<AppSettings> | null;
  usage: Partial<UsageMetrics> | null;
  tiktok_status: Partial<TikTokStatus> | null;
}

interface QueueItemRow {
  id: string;
  room_id: number;
  bucket: "queue" | "active" | "history";
  position: number;
  status: QueueItem["status"];
  raw_query: string;
  display_title: string;
  submitter: Submitter;
  lookup_status: QueueItem["lookupStatus"];
  roblox_game: RobloxGameMatch | null;
  candidates: RobloxGameMatch[] | null;
  manual_match: boolean;
  featured: boolean;
  auto_confirm_here: boolean;
  gift_diamonds: number;
  gift_count: number;
  last_gift_name: string | null;
  last_gift_icon_url: string | null;
  gifted_at: number | null;
  url_requested_at: number | null;
  added_at: number;
  activated_at: number | null;
  timer_duration_sec: number | null;
  timer_ends_at: number | null;
  confirmed_at: number | null;
  finished_at: number | null;
}

interface GiftBumpRow {
  id: string;
  room_id: number;
  timestamp_ms: number;
  sender: Submitter;
  gift_name: string;
  gift_count: number;
  unit_diamonds: number;
  total_diamonds: number;
  gift_icon_url: string | null;
  game_item_id: string | null;
  game_title: string | null;
  queue_position: number | null;
  applied: boolean;
  simulated: boolean;
}

interface PendingGiftRow {
  id: number;
  room_id: number;
  sender_key: string;
  sender: Submitter;
  diamonds: number;
  gift_count: number;
  last_gift_name: string;
  last_gift_icon_url: string | null;
  updated_at: number;
}

export function sanitizeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  const confirmRaw = Number(raw?.confirmSeconds);
  const confirmSeconds = Number.isFinite(confirmRaw)
    ? Math.max(5, Math.min(120, Math.round(confirmRaw)))
    : DEFAULT_SETTINGS.confirmSeconds;

  const scrollRaw = Number(raw?.autoScrollIntervalSec);
  const autoScrollIntervalSec = !Number.isFinite(scrollRaw)
    ? DEFAULT_SETTINGS.autoScrollIntervalSec
    : scrollRaw <= 0
      ? 0
      : Math.max(3, Math.min(120, Math.round(scrollRaw)));

  const dupPolicy: DuplicateUserPolicy =
    raw?.duplicateUserPolicy === "replace" || raw?.duplicateUserPolicy === "allow"
      ? raw.duplicateUserPolicy
      : "ignore";

  return {
    playCommand: normalizeCommandPrefix(raw?.playCommand ?? DEFAULT_SETTINGS.playCommand, "!play"),
    hereCommand: normalizeCommandPrefix(raw?.hereCommand ?? DEFAULT_SETTINGS.hereCommand, "!here"),
    confirmSeconds,
    duplicateUserPolicy: dupPolicy,
    autoAdvanceOnTimeout: Boolean(raw?.autoAdvanceOnTimeout),
    giftBumpEnabled: Boolean(raw?.giftBumpEnabled),
    soundEnabled: raw?.soundEnabled === undefined ? true : Boolean(raw.soundEnabled),
    autoScrollIntervalSec,
    queuePaused: Boolean(raw?.queuePaused),
    queuePauseNote: typeof raw?.queuePauseNote === "string" ? raw.queuePauseNote.trim().slice(0, 80) : "",
    tiktokUsername:
      typeof raw?.tiktokUsername === "string" ? raw.tiktokUsername.trim().replace(/^@+/, "") : "",
    onboardingCompleted: Boolean(raw?.onboardingCompleted),
  };
}

function rowToQueueItem(r: QueueItemRow): QueueItem {
  return {
    id: r.id,
    rawQuery: r.raw_query,
    displayTitle: r.display_title,
    submitter: r.submitter,
    status: r.status,
    lookupStatus: r.lookup_status,
    robloxGame: r.roblox_game,
    candidates: Array.isArray(r.candidates) ? r.candidates : [],
    manualMatch: r.manual_match || undefined,
    featured: r.featured || undefined,
    autoConfirmHere: r.auto_confirm_here || undefined,
    giftDiamonds: r.gift_diamonds || undefined,
    giftCount: r.gift_count || undefined,
    lastGiftName: r.last_gift_name || undefined,
    lastGiftIconUrl: r.last_gift_icon_url || undefined,
    giftedAt: r.gifted_at ? Number(r.gifted_at) : undefined,
    urlRequestedAt: r.url_requested_at ? Number(r.url_requested_at) : undefined,
    addedAt: Number(r.added_at),
    activatedAt: r.activated_at ? Number(r.activated_at) : undefined,
    timerDurationSec: r.timer_duration_sec ?? undefined,
    timerEndsAt: r.timer_ends_at ? Number(r.timer_ends_at) : undefined,
    confirmedAt: r.confirmed_at ? Number(r.confirmed_at) : undefined,
    finishedAt: r.finished_at ? Number(r.finished_at) : undefined,
  };
}

function rowToGiftRecord(r: GiftBumpRow): GiftBumpRecord {
  return {
    id: r.id,
    timestamp: Number(r.timestamp_ms),
    sender: r.sender,
    giftName: r.gift_name,
    giftCount: r.gift_count,
    unitDiamonds: r.unit_diamonds,
    totalDiamonds: r.total_diamonds,
    giftIconUrl: r.gift_icon_url || undefined,
    gameItemId: r.game_item_id || undefined,
    gameTitle: r.game_title,
    queuePosition: r.queue_position ?? undefined,
    applied: r.applied,
    simulated: r.simulated || undefined,
  };
}

function isSameGameEntry(
  a: { rawQuery: string; displayTitle: string; robloxGame: RobloxGameMatch | null },
  b: { rawQuery: string; displayTitle: string; robloxGame: RobloxGameMatch | null },
): boolean {
  if (a.robloxGame && b.robloxGame) {
    if (
      a.robloxGame.universeId === b.robloxGame.universeId ||
      a.robloxGame.rootPlaceId === b.robloxGame.rootPlaceId
    ) {
      return true;
    }
  }
  const placeA = a.robloxGame?.rootPlaceId ?? extractPlaceId(a.rawQuery);
  const placeB = b.robloxGame?.rootPlaceId ?? extractPlaceId(b.rawQuery);
  if (placeA && placeB && placeA === placeB) return true;

  const titlesA = new Set(
    [normalizeTitle(a.displayTitle), normalizeTitle(a.rawQuery)].filter((s) => s.length > 0),
  );
  const titlesB = [normalizeTitle(b.displayTitle), normalizeTitle(b.rawQuery)].filter((s) => s.length > 0);
  return titlesB.some((tb) => titlesA.has(tb));
}

interface LoadedRoomContext {
  sb: SupabaseClient;
  room: RoomRow;
  settings: AppSettings;
  usage: UsageMetrics;
  tiktok: TikTokStatus;
  queue: QueueItem[];
  active: QueueItem | null;
  history: QueueItem[];
  gifts: GiftBumpRecord[];
  pendingGifts: PendingGiftRow[];
}

async function loadRoom(sb: SupabaseClient, includePending: boolean): Promise<LoadedRoomContext | null> {
  const { data: roomData, error: roomErr } = await sb
    .from("rooms")
    .select("id, public_id, settings, usage, tiktok_status")
    .limit(1)
    .maybeSingle();

  if (roomErr || !roomData) return null;
  const room = roomData as RoomRow;

  const [itemsRes, giftsRes, pendingRes] = await Promise.all([
    sb
      .from("queue_items")
      .select("*")
      .eq("room_id", room.id)
      .order("position", { ascending: true })
      .order("added_at", { ascending: true }),
    sb
      .from("gift_bumps")
      .select("*")
      .eq("room_id", room.id)
      .order("timestamp_ms", { ascending: false })
      .limit(MAX_GIFTS),
    includePending
      ? sb.from("pending_gifts").select("*").eq("room_id", room.id)
      : Promise.resolve({ data: [] as PendingGiftRow[], error: null }),
  ]);

  const queue: QueueItem[] = [];
  let active: QueueItem | null = null;
  const history: QueueItem[] = [];

  for (const row of (itemsRes.data ?? []) as QueueItemRow[]) {
    const item = rowToQueueItem(row);
    if (row.bucket === "active") active = item;
    else if (row.bucket === "queue") queue.push(item);
    else if (row.bucket === "history") history.push(item);
  }
  history.sort((a, b) => (b.finishedAt ?? b.addedAt) - (a.finishedAt ?? a.addedAt));

  const settings = sanitizeSettings(room.settings);
  const rawPlayed = Number(room.usage?.gamesPlayed);
  const rawLastFeatured = Number(room.usage?.lastFeaturedAt);
  const usage: UsageMetrics = {
    gamesPlayed: Number.isFinite(rawPlayed) && rawPlayed > 0 ? Math.floor(rawPlayed) : 0,
    ...(Number.isFinite(rawLastFeatured) && rawLastFeatured > 0
      ? { lastFeaturedAt: rawLastFeatured }
      : {}),
  };

  const tiktok: TikTokStatus = {
    state: (room.tiktok_status?.state as TikTokStatus["state"]) || "disconnected",
    username: room.tiktok_status?.username || settings.tiktokUsername || "",
    ...(typeof room.tiktok_status?.viewerCount === "number"
      ? { viewerCount: room.tiktok_status.viewerCount }
      : {}),
    ...(room.tiktok_status?.error ? { error: room.tiktok_status.error } : {}),
  };

  return {
    sb,
    room,
    settings,
    usage,
    tiktok,
    queue,
    active,
    history: history.slice(0, MAX_HISTORY),
    gifts: ((giftsRes.data ?? []) as GiftBumpRow[]).map(rowToGiftRecord),
    pendingGifts: (pendingRes.data ?? []) as PendingGiftRow[],
  };
}

function buildSnapshot(ctx: LoadedRoomContext): PublicSnapshot {
  return {
    publicId: ctx.room.public_id,
    queue: ctx.queue,
    active: ctx.active,
    history: ctx.history,
    gifts: ctx.gifts,
    settings: ctx.settings,
    tiktok: ctx.tiktok,
    serverNow: Date.now(),
  };
}

async function persistQueueOrder(ctx: LoadedRoomContext): Promise<void> {
  await Promise.all(
    ctx.queue.map((item, idx) =>
      ctx.sb
        .from("queue_items")
        .update({ bucket: "queue", position: idx, status: "queued" })
        .eq("id", item.id)
        .eq("room_id", ctx.room.id),
    ),
  );
}

async function touchRoom(ctx: LoadedRoomContext): Promise<void> {
  await ctx.sb
    .from("rooms")
    .update({
      settings: ctx.settings,
      usage: ctx.usage,
      tiktok_status: ctx.tiktok,
      updated_at: new Date().toISOString(),
    })
    .eq("id", ctx.room.id);
}

function makeChatEvent(
  kind: ChatFeedItem["kind"],
  text: string,
  options: { user?: Submitter; note?: string; simulated?: boolean } = {},
): ChatFeedItem {
  return {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    kind,
    user: options.user,
    text,
    note: options.note,
    simulated: options.simulated,
  };
}

async function pushBroadcast(
  publicId: string,
  snapshot: PublicSnapshot,
  extras: { sound?: SoundCue; chatEvents?: ChatFeedItem[] } = {},
): Promise<void> {
  await broadcastRoomUpdate(publicId, "room_update", {
    snapshot,
    ...(extras.sound ? { sound: extras.sound } : {}),
    ...(extras.chatEvents && extras.chatEvents.length > 0 ? { chatEvents: extras.chatEvents } : {}),
  });
}

async function checkAndApplyExpiry(ctx: LoadedRoomContext, allowWrite: boolean): Promise<{
  changed: boolean;
  sound?: SoundCue;
  chatEvents: ChatFeedItem[];
}> {
  const chatEvents: ChatFeedItem[] = [];
  if (!ctx.active || ctx.active.status !== "waiting_here" || !ctx.active.timerEndsAt) {
    return { changed: false, chatEvents };
  }
  const now = Date.now();
  if (ctx.active.timerEndsAt > now) {
    return { changed: false, chatEvents };
  }

  ctx.active.status = "timed_out";
  delete ctx.active.timerEndsAt;

  if (allowWrite) {
    await ctx.sb
      .from("queue_items")
      .update({ status: "timed_out", timer_ends_at: null })
      .eq("id", ctx.active.id)
      .eq("room_id", ctx.room.id);
    chatEvents.push(
      makeChatEvent(
        "system",
        `@${ctx.active.submitter.uniqueId} did not type ${ctx.settings.hereCommand} in time for "${ctx.active.displayTitle}".`,
      ),
    );
    await touchRoom(ctx);
  }
  return { changed: true, sound: "timeout", chatEvents };
}

export async function createRoom(): Promise<{
  publicId: string;
  hostSecret: string;
  snapshot: PublicSnapshot;
}> {
  const hostSecret = crypto.randomBytes(24).toString("hex");
  const publicId = `pub_${crypto.randomBytes(10).toString("hex")}`;
  const sb = createHostSupabase(hostSecret);

  const { data, error } = await sb
    .from("rooms")
    .insert({
      public_id: publicId,
      host_secret_hash: hashSecret(hostSecret),
      settings: DEFAULT_SETTINGS,
      usage: { gamesPlayed: 0 },
      tiktok_status: { state: "disconnected", username: "" },
    })
    .select("id, public_id, settings, usage, tiktok_status")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Could not create room in Supabase.");
  }

  return {
    publicId,
    hostSecret,
    snapshot: {
      publicId,
      queue: [],
      active: null,
      history: [],
      gifts: [],
      settings: { ...DEFAULT_SETTINGS },
      tiktok: { state: "disconnected", username: "" },
      serverNow: Date.now(),
    },
  };
}

export async function getRoomSnapshotByHost(hostSecret: string): Promise<PublicSnapshot | null> {
  const sb = createHostSupabase(hostSecret);
  const ctx = await loadRoom(sb, false);
  if (!ctx) return null;
  const exp = await checkAndApplyExpiry(ctx, true);
  const snapshot = buildSnapshot(ctx);
  if (exp.changed) {
    await pushBroadcast(ctx.room.public_id, snapshot, { sound: exp.sound, chatEvents: exp.chatEvents });
  }
  return snapshot;
}

export async function getRoomSnapshotByPublicId(publicId: string): Promise<PublicSnapshot | null> {
  const sb = createPublicSupabase(publicId);
  const ctx = await loadRoom(sb, false);
  if (!ctx) return null;
  await checkAndApplyExpiry(ctx, false);
  return buildSnapshot(ctx);
}

async function maybeEnqueueFeatured(
  ctx: LoadedRoomContext,
  chatEvents: ChatFeedItem[],
): Promise<void> {
  if (ctx.settings.queuePaused) return;
  if (ctx.usage.gamesPlayed < FEATURED_MIN_USES) return;
  const now = Date.now();
  if (typeof ctx.usage.lastFeaturedAt === "number" && now - ctx.usage.lastFeaturedAt < FEATURED_COOLDOWN_MS) {
    return;
  }
  const exists =
    (ctx.active &&
      isSameGameEntry({ rawQuery: FEATURED_GAME.url, displayTitle: FEATURED_GAME.title, robloxGame: null }, ctx.active)) ||
    ctx.queue.some((q) =>
      isSameGameEntry({ rawQuery: FEATURED_GAME.url, displayTitle: FEATURED_GAME.title, robloxGame: null }, q),
    );
  if (exists) return;

  const lookup = await searchRobloxGames(FEATURED_GAME.url);
  const id = crypto.randomUUID();
  const item: QueueItem = {
    id,
    rawQuery: FEATURED_GAME.url,
    displayTitle: lookup.matched?.name || FEATURED_GAME.title,
    submitter: { ...FEATURED_GAME.submitter },
    status: "queued",
    lookupStatus: lookup.matched ? "matched" : "unmatched",
    robloxGame: lookup.matched,
    candidates: lookup.candidates,
    featured: true,
    autoConfirmHere: true,
    addedAt: now,
  };

  ctx.queue.push(item);
  ctx.usage.lastFeaturedAt = now;
  await ctx.sb.from("queue_items").insert({
    id: item.id,
    room_id: ctx.room.id,
    bucket: "queue",
    position: ctx.queue.length - 1,
    status: "queued",
    raw_query: item.rawQuery,
    display_title: item.displayTitle,
    submitter: item.submitter,
    lookup_status: item.lookupStatus,
    roblox_game: item.robloxGame,
    candidates: item.candidates,
    featured: true,
    auto_confirm_here: true,
    added_at: now,
  });

  chatEvents.push(
    makeChatEvent(
      "system",
      `Added creator pick "${item.displayTitle}" by @${FEATURED_GAME.submitter.uniqueId} to queue (#${ctx.queue.length}) — ${ctx.settings.hereCommand} auto-approved!`,
    ),
  );
}

async function archiveActiveItem(
  ctx: LoadedRoomContext,
  chatEvents: ChatFeedItem[],
  forcedStatus?: "completed" | "skipped",
): Promise<void> {
  if (!ctx.active) return;
  const status = forcedStatus ?? (ctx.active.status === "playing" ? "completed" : "skipped");
  const now = Date.now();
  const wasFeatured = Boolean(ctx.active.featured);
  const archived: QueueItem = { ...ctx.active, status, finishedAt: now };
  delete archived.timerEndsAt;

  await ctx.sb
    .from("queue_items")
    .update({
      bucket: "history",
      position: 0,
      status,
      timer_ends_at: null,
      finished_at: now,
    })
    .eq("id", archived.id)
    .eq("room_id", ctx.room.id);

  ctx.history.unshift(archived);
  ctx.active = null;

  if (status === "completed" && !wasFeatured) {
    ctx.usage.gamesPlayed += 1;
    await maybeEnqueueFeatured(ctx, chatEvents);
  }
}

async function activateQueueItem(
  ctx: LoadedRoomContext,
  id: string,
  chatEvents: ChatFeedItem[],
): Promise<{ item: QueueItem | null; sound?: SoundCue }> {
  const idx = ctx.queue.findIndex((q) => q.id === id);
  if (idx === -1) return { item: null };

  const [selected] = ctx.queue.splice(idx, 1);

  if (ctx.active) {
    if (ctx.active.status === "playing") {
      await archiveActiveItem(ctx, chatEvents, "completed");
    } else if (ctx.active.status === "timed_out") {
      await archiveActiveItem(ctx, chatEvents, "skipped");
    } else if (ctx.active.status === "waiting_here") {
      const returned: QueueItem = { ...ctx.active, status: "queued" };
      delete returned.activatedAt;
      delete returned.timerDurationSec;
      delete returned.timerEndsAt;
      ctx.queue.unshift(returned);
      await ctx.sb
        .from("queue_items")
        .update({
          bucket: "queue",
          status: "queued",
          activated_at: null,
          timer_duration_sec: null,
          timer_ends_at: null,
        })
        .eq("id", returned.id)
        .eq("room_id", ctx.room.id);
      ctx.active = null;
    }
  }

  const now = Date.now();
  delete selected.finishedAt;

  if (selected.autoConfirmHere) {
    selected.status = "playing";
    selected.activatedAt = now;
    selected.confirmedAt = now;
    delete selected.timerDurationSec;
    delete selected.timerEndsAt;
    ctx.active = selected;

    await ctx.sb
      .from("queue_items")
      .update({
        bucket: "active",
        position: 0,
        status: "playing",
        activated_at: now,
        confirmed_at: now,
        timer_duration_sec: null,
        timer_ends_at: null,
        finished_at: null,
      })
      .eq("id", selected.id)
      .eq("room_id", ctx.room.id);

    await persistQueueOrder(ctx);
    chatEvents.push(
      makeChatEvent(
        "system",
        `Auto-approved ${ctx.settings.hereCommand} for "${selected.displayTitle}" (@${selected.submitter.uniqueId}) — ready to play!`,
      ),
    );
    return { item: selected, sound: "confirm" };
  }

  const durationSec = ctx.settings.confirmSeconds;
  selected.status = "waiting_here";
  selected.activatedAt = now;
  selected.timerDurationSec = durationSec;
  selected.timerEndsAt = now + durationSec * 1000;
  delete selected.confirmedAt;
  ctx.active = selected;

  await ctx.sb
    .from("queue_items")
    .update({
      bucket: "active",
      position: 0,
      status: "waiting_here",
      activated_at: now,
      timer_duration_sec: durationSec,
      timer_ends_at: selected.timerEndsAt,
      confirmed_at: null,
      finished_at: null,
    })
    .eq("id", selected.id)
    .eq("room_id", ctx.room.id);

  await persistQueueOrder(ctx);
  chatEvents.push(
    makeChatEvent(
      "system",
      `Waiting ${durationSec}s for @${selected.submitter.uniqueId} to type ${ctx.settings.hereCommand} for "${selected.displayTitle}"`,
    ),
  );
  return { item: selected, sound: "timer_start" };
}

export type RoomActionPayload =
  | { type: "chat"; sender: Submitter; comment: string; simulated?: boolean }
  | { type: "gift"; gift: IncomingGift; simulated?: boolean }
  | { type: "add_game"; query: string; username?: string }
  | { type: "activate"; id: string }
  | { type: "next" }
  | { type: "confirm" }
  | { type: "retry" }
  | { type: "finish" }
  | { type: "move_to_back"; advance?: boolean }
  | { type: "move_queued"; id: string; direction: "up" | "down" | "top" }
  | { type: "remove_queued"; id: string }
  | { type: "match"; id: string; game: RobloxGameMatch | null }
  | { type: "ask_url"; id: string }
  | { type: "requeue_history"; id: string }
  | { type: "pause"; paused?: boolean; note?: string }
  | { type: "clear"; scope: "queue" | "history" | "all" }
  | { type: "clear_gifts" }
  | { type: "settings"; patch: Partial<AppSettings> }
  | { type: "tiktok_status"; status: TikTokStatus }
  | { type: "expire_check" };

export async function runRoomAction(
  hostSecret: string,
  action: RoomActionPayload,
): Promise<{
  ok: boolean;
  result?: string;
  promptText?: string;
  queuePosition?: number;
  error?: string;
  snapshot: PublicSnapshot;
  chatEvents: ChatFeedItem[];
  sound?: SoundCue;
}> {
  const sb = createHostSupabase(hostSecret);
  const ctx = await loadRoom(sb, true);
  if (!ctx) {
    throw new Error("Room not found or invalid host secret.");
  }

  const chatEvents: ChatFeedItem[] = [];
  let sound: SoundCue | undefined;
  let resultTag: string | undefined;
  let promptText: string | undefined;
  let queuePosition: number | undefined;

  // Always check timer expiry first unless the action itself is confirm/next
  if (action.type !== "confirm" && action.type !== "next") {
    const exp = await checkAndApplyExpiry(ctx, true);
    if (exp.changed) {
      chatEvents.push(...exp.chatEvents);
      sound = exp.sound;
    }
  }

  const findUnmatchedFor = (sender: Submitter): QueueItem | null => {
    if (
      ctx.active &&
      (ctx.active.lookupStatus === "unmatched" || ctx.active.lookupStatus === "error") &&
      isSameSubmitter(ctx.active.submitter, sender)
    ) {
      return ctx.active;
    }
    return (
      ctx.queue.find(
        (q) => (q.lookupStatus === "unmatched" || q.lookupStatus === "error") && isSameSubmitter(q.submitter, sender),
      ) ?? null
    );
  };

  const enqueueItem = async (
    query: string,
    sender: Submitter,
    simulated: boolean,
    chatText?: string,
  ): Promise<{ action: string; item?: QueueItem }> => {
    const rawText = chatText ?? `${ctx.settings.playCommand} ${query}`;
    const existingIdx = ctx.queue.findIndex((q) => isSameSubmitter(q.submitter, sender));
    const isActiveSameUser = ctx.active ? isSameSubmitter(ctx.active.submitter, sender) : false;

    if (ctx.settings.duplicateUserPolicy === "ignore" && (existingIdx !== -1 || isActiveSameUser)) {
      chatEvents.push(
        makeChatEvent("play", rawText, {
          user: sender,
          note: isActiveSameUser ? "Already active right now" : `Already in queue (#${existingIdx + 1})`,
          simulated,
        }),
      );
      return { action: "duplicate_ignored" };
    }

    // Lookup Roblox game inline on Vercel serverless so the result is immediately stored in Postgres!
    const lookup = await searchRobloxGames(query);
    const resolvedTitle = lookup.matched?.name || query;
    const lookupStatus = lookup.matched ? "matched" : "unmatched";

    const excludeId =
      ctx.settings.duplicateUserPolicy === "replace" && existingIdx !== -1
        ? ctx.queue[existingIdx].id
        : undefined;

    const dupActive =
      ctx.active &&
      ctx.active.id !== excludeId &&
      isSameGameEntry({ rawQuery: query, displayTitle: resolvedTitle, robloxGame: lookup.matched }, ctx.active);
    const dupQueueIdx = ctx.queue.findIndex(
      (q) =>
        q.id !== excludeId &&
        isSameGameEntry({ rawQuery: query, displayTitle: resolvedTitle, robloxGame: lookup.matched }, q),
    );

    if (dupActive || dupQueueIdx !== -1) {
      const targetTitle = dupActive ? ctx.active!.displayTitle : ctx.queue[dupQueueIdx].displayTitle;
      const note = dupActive
        ? `"${targetTitle}" is already active right now`
        : `"${targetTitle}" is already in queue (#${dupQueueIdx + 1})`;
      chatEvents.push(makeChatEvent("play", rawText, { user: sender, note, simulated }));
      return { action: "duplicate_game" };
    }

    if (ctx.settings.duplicateUserPolicy === "replace" && existingIdx !== -1) {
      const existing = ctx.queue[existingIdx];
      existing.rawQuery = query;
      existing.displayTitle = resolvedTitle;
      existing.lookupStatus = lookupStatus;
      existing.robloxGame = lookup.matched;
      existing.candidates = lookup.candidates;
      existing.manualMatch = false;
      existing.submitter = { ...sender };

      await ctx.sb
        .from("queue_items")
        .update({
          raw_query: query,
          display_title: resolvedTitle,
          lookup_status: lookupStatus,
          roblox_game: lookup.matched,
          candidates: lookup.candidates,
          manual_match: false,
          submitter: sender,
        })
        .eq("id", existing.id)
        .eq("room_id", ctx.room.id);

      chatEvents.push(
        makeChatEvent("play", rawText, {
          user: sender,
          note: `Updated queue slot #${existingIdx + 1}`,
          simulated,
        }),
      );
      sound = "enqueue";
      return { action: "replaced", item: existing };
    }

    const now = Date.now();
    const item: QueueItem = {
      id: crypto.randomUUID(),
      rawQuery: query,
      displayTitle: resolvedTitle,
      submitter: { ...sender },
      status: "queued",
      lookupStatus,
      robloxGame: lookup.matched,
      candidates: lookup.candidates,
      addedAt: now,
    };

    let appliedPendingDiamonds = 0;
    if (ctx.settings.giftBumpEnabled) {
      const sKey = submitterKey(sender);
      const pending = ctx.pendingGifts.find(
        (p) => p.sender_key === sKey || isSameSubmitter(p.sender, sender),
      );
      if (pending) {
        appliedPendingDiamonds = pending.diamonds;
        item.giftDiamonds = pending.diamonds;
        item.giftCount = pending.gift_count;
        item.lastGiftName = pending.last_gift_name;
        if (pending.last_gift_icon_url) item.lastGiftIconUrl = pending.last_gift_icon_url;
        item.giftedAt = Number(pending.updated_at);
        await ctx.sb.from("pending_gifts").delete().eq("id", pending.id).eq("room_id", ctx.room.id);
      }
    }

    ctx.queue.push(item);
    if (appliedPendingDiamonds > 0) {
      ctx.queue.sort((a, b) => (b.giftDiamonds ?? 0) - (a.giftDiamonds ?? 0));
    }
    const pos = ctx.queue.findIndex((q) => q.id === item.id) + 1;

    await ctx.sb.from("queue_items").insert({
      id: item.id,
      room_id: ctx.room.id,
      bucket: "queue",
      position: pos - 1,
      status: "queued",
      raw_query: item.rawQuery,
      display_title: item.displayTitle,
      submitter: item.submitter,
      lookup_status: item.lookupStatus,
      roblox_game: item.robloxGame,
      candidates: item.candidates,
      gift_diamonds: item.giftDiamonds ?? 0,
      gift_count: item.giftCount ?? 0,
      last_gift_name: item.lastGiftName ?? null,
      last_gift_icon_url: item.lastGiftIconUrl ?? null,
      gifted_at: item.giftedAt ?? null,
      added_at: now,
    });

    if (appliedPendingDiamonds > 0) {
      await persistQueueOrder(ctx);
      for (const rec of ctx.gifts) {
        if (!rec.applied && isSameSubmitter(rec.sender, sender)) {
          rec.applied = true;
          rec.gameItemId = item.id;
          rec.gameTitle = item.displayTitle;
          rec.queuePosition = pos;
          await ctx.sb
            .from("gift_bumps")
            .update({
              applied: true,
              game_item_id: item.id,
              game_title: item.displayTitle,
              queue_position: pos,
            })
            .eq("id", rec.id)
            .eq("room_id", ctx.room.id);
        }
      }
    }

    chatEvents.push(
      makeChatEvent("play", rawText, {
        user: sender,
        note:
          appliedPendingDiamonds > 0
            ? `Added & bumped to #${pos} via ${appliedPendingDiamonds.toLocaleString()} 💎 gift!`
            : `Added to queue (#${pos})`,
        simulated,
      }),
    );

    if (lookupStatus === "unmatched") {
      chatEvents.push(
        makeChatEvent(
          "system",
          `Couldn't find "${query}" on Roblox — ask @${sender.uniqueId} to paste the Roblox URL, Place/Experience ID, or "${ctx.settings.playCommand} Game - Creator" in chat!`,
        ),
      );
    }

    sound = appliedPendingDiamonds > 0 ? "gift" : "enqueue";
    return { action: "enqueued", item };
  };

  switch (action.type) {
    case "chat": {
      const text = (action.comment || "").trim();
      const sender = action.sender;
      const simulated = Boolean(action.simulated);

      if (ctx.active?.status === "waiting_here" && isHereCommand(text, ctx.settings.hereCommand)) {
        if (isSameSubmitter(ctx.active.submitter, sender)) {
          const now = Date.now();
          ctx.active.status = "playing";
          ctx.active.confirmedAt = now;
          delete ctx.active.timerEndsAt;
          await ctx.sb
            .from("queue_items")
            .update({ status: "playing", confirmed_at: now, timer_ends_at: null })
            .eq("id", ctx.active.id)
            .eq("room_id", ctx.room.id);
          chatEvents.push(
            makeChatEvent("here_ok", text, {
              user: sender,
              note: `Confirmed "${ctx.active.displayTitle}"!`,
              simulated,
            }),
          );
          sound = "confirm";
          resultTag = "confirmed";
          break;
        } else {
          chatEvents.push(
            makeChatEvent("here_ignored", text, {
              user: sender,
              note: `Waiting for @${ctx.active.submitter.uniqueId}`,
              simulated,
            }),
          );
          resultTag = "here_wrong_user";
          break;
        }
      }

      const playQuery = parsePlayCommand(text, ctx.settings.playCommand);
      if (playQuery) {
        const unmatchedExisting = findUnmatchedFor(sender);
        if (unmatchedExisting && (extractPlaceId(playQuery) || parseGameAndAuthor(playQuery))) {
          const lookup = await searchRobloxGames(playQuery);
          unmatchedExisting.rawQuery = playQuery;
          if (lookup.matched) {
            unmatchedExisting.robloxGame = lookup.matched;
            unmatchedExisting.displayTitle = lookup.matched.name;
            unmatchedExisting.lookupStatus = "matched";
            unmatchedExisting.candidates = lookup.candidates;
            delete unmatchedExisting.urlRequestedAt;
          } else {
            unmatchedExisting.candidates = lookup.candidates;
          }
          await ctx.sb
            .from("queue_items")
            .update({
              raw_query: playQuery,
              display_title: unmatchedExisting.displayTitle,
              lookup_status: unmatchedExisting.lookupStatus,
              roblox_game: unmatchedExisting.robloxGame,
              candidates: unmatchedExisting.candidates,
              url_requested_at: unmatchedExisting.urlRequestedAt ?? null,
            })
            .eq("id", unmatchedExisting.id)
            .eq("room_id", ctx.room.id);
          chatEvents.push(
            makeChatEvent("play", text, {
              user: sender,
              note: lookup.matched
                ? `Matched to "${lookup.matched.name}"!`
                : `Updated search query for existing entry`,
              simulated,
            }),
          );
          resultTag = "updated_from_url";
          break;
        }

        if (ctx.settings.queuePaused) {
          const noteSuffix = ctx.settings.queuePauseNote ? ` (${ctx.settings.queuePauseNote})` : "";
          chatEvents.push(
            makeChatEvent("play", text, {
              user: sender,
              note: `Queue is paused for new entries${noteSuffix}`,
              simulated,
            }),
          );
          resultTag = "queue_paused";
          break;
        }

        const enq = await enqueueItem(playQuery, sender, simulated, text);
        resultTag = enq.action;
        break;
      }

      // Check follow-up URL / Place or Experience ID for unmatched entry
      const followUpId = extractPlaceIdFromFollowUp(text);
      if (followUpId) {
        const unmatched = findUnmatchedFor(sender);
        if (unmatched) {
          const lookup = await searchRobloxGames(String(followUpId));
          if (lookup.matched) {
            unmatched.rawQuery = String(followUpId);
            unmatched.robloxGame = lookup.matched;
            unmatched.displayTitle = lookup.matched.name;
            unmatched.lookupStatus = "matched";
            unmatched.candidates = lookup.candidates;
            delete unmatched.urlRequestedAt;
            await ctx.sb
              .from("queue_items")
              .update({
                raw_query: unmatched.rawQuery,
                display_title: unmatched.displayTitle,
                lookup_status: "matched",
                roblox_game: unmatched.robloxGame,
                candidates: unmatched.candidates,
                url_requested_at: null,
              })
              .eq("id", unmatched.id)
              .eq("room_id", ctx.room.id);
            chatEvents.push(
              makeChatEvent("play", text, {
                user: sender,
                note: `Matched to "${lookup.matched.name}" from ID ${followUpId}!`,
                simulated,
              }),
            );
            resultTag = "updated_from_url";
            break;
          }
        }
      }

      chatEvents.push(makeChatEvent("chat", text, { user: sender, simulated }));
      resultTag = "chat";
      break;
    }

    case "gift": {
      const g = action.gift;
      const simulated = Boolean(action.simulated);
      const giftName = (g.giftName || "TikTok Gift").trim() || "TikTok Gift";
      const unitDiamonds = Math.max(1, Math.round(Number(g.unitDiamonds) || 1));
      const giftCount = Math.max(1, Math.round(Number(g.giftCount) || 1));
      const totalDiamonds = Math.max(1, Math.round(Number(g.totalDiamonds) || unitDiamonds * giftCount));
      const sender = g.sender;
      const giftLabel = giftCount > 1 ? `${giftCount}× ${giftName}` : giftName;
      const chatText = `Sent ${giftLabel} (${totalDiamonds.toLocaleString()} 💎)`;

      if (!ctx.settings.giftBumpEnabled) {
        chatEvents.push(
          makeChatEvent("gift", chatText, {
            user: sender,
            note: "Gift received (queue bumps off in Settings)",
            simulated,
          }),
        );
        resultTag = "disabled";
        break;
      }

      const now = Date.now();
      const qIdx = ctx.queue.findIndex((item) => isSameSubmitter(item.submitter, sender));
      if (qIdx !== -1) {
        const item = ctx.queue[qIdx];
        item.giftDiamonds = (item.giftDiamonds ?? 0) + totalDiamonds;
        item.giftCount = (item.giftCount ?? 0) + giftCount;
        item.lastGiftName = giftName;
        if (g.giftIconUrl) item.lastGiftIconUrl = g.giftIconUrl;
        item.giftedAt = now;

        ctx.queue.sort((a, b) => (b.giftDiamonds ?? 0) - (a.giftDiamonds ?? 0));
        const newPos = ctx.queue.findIndex((q) => q.id === item.id) + 1;

        await ctx.sb
          .from("queue_items")
          .update({
            gift_diamonds: item.giftDiamonds,
            gift_count: item.giftCount,
            last_gift_name: item.lastGiftName,
            last_gift_icon_url: item.lastGiftIconUrl ?? null,
            gifted_at: now,
          })
          .eq("id", item.id)
          .eq("room_id", ctx.room.id);
        await persistQueueOrder(ctx);

        const rec: GiftBumpRecord = {
          id: crypto.randomUUID(),
          timestamp: now,
          sender,
          giftName,
          giftCount,
          unitDiamonds,
          totalDiamonds,
          giftIconUrl: g.giftIconUrl,
          gameItemId: item.id,
          gameTitle: item.displayTitle,
          queuePosition: newPos,
          applied: true,
          simulated,
        };
        ctx.gifts.unshift(rec);
        await ctx.sb.from("gift_bumps").insert({
          id: rec.id,
          room_id: ctx.room.id,
          timestamp_ms: now,
          sender,
          gift_name: giftName,
          gift_count: giftCount,
          unit_diamonds: unitDiamonds,
          total_diamonds: totalDiamonds,
          gift_icon_url: g.giftIconUrl ?? null,
          game_item_id: item.id,
          game_title: item.displayTitle,
          queue_position: newPos,
          applied: true,
          simulated,
        });

        chatEvents.push(
          makeChatEvent("gift", chatText, {
            user: sender,
            note: `Bumped "${item.displayTitle}" to #${newPos} (${item.giftDiamonds.toLocaleString()} 💎 total)`,
            simulated,
          }),
        );
        sound = "gift";
        resultTag = "bumped";
        queuePosition = newPos;
        break;
      }

      if (ctx.active && isSameSubmitter(ctx.active.submitter, sender)) {
        ctx.active.giftDiamonds = (ctx.active.giftDiamonds ?? 0) + totalDiamonds;
        ctx.active.giftCount = (ctx.active.giftCount ?? 0) + giftCount;
        ctx.active.lastGiftName = giftName;
        ctx.active.giftedAt = now;
        await ctx.sb
          .from("queue_items")
          .update({
            gift_diamonds: ctx.active.giftDiamonds,
            gift_count: ctx.active.giftCount,
            last_gift_name: giftName,
            gifted_at: now,
          })
          .eq("id", ctx.active.id)
          .eq("room_id", ctx.room.id);

        const rec: GiftBumpRecord = {
          id: crypto.randomUUID(),
          timestamp: now,
          sender,
          giftName,
          giftCount,
          unitDiamonds,
          totalDiamonds,
          gameItemId: ctx.active.id,
          gameTitle: ctx.active.displayTitle,
          applied: true,
          simulated,
        };
        ctx.gifts.unshift(rec);
        await ctx.sb.from("gift_bumps").insert({
          id: rec.id,
          room_id: ctx.room.id,
          timestamp_ms: now,
          sender,
          gift_name: giftName,
          gift_count: giftCount,
          unit_diamonds: unitDiamonds,
          total_diamonds: totalDiamonds,
          game_item_id: ctx.active.id,
          game_title: ctx.active.displayTitle,
          applied: true,
          simulated,
        });

        chatEvents.push(
          makeChatEvent("gift", chatText, {
            user: sender,
            note: `Credited to active game "${ctx.active.displayTitle}"`,
            simulated,
          }),
        );
        sound = "gift";
        resultTag = "credited_active";
        break;
      }

      // Pending pre-queue credit
      const sKey = submitterKey(sender);
      const existingPending = ctx.pendingGifts.find((p) => p.sender_key === sKey);
      const newDiamonds = (existingPending?.diamonds ?? 0) + totalDiamonds;
      const newCount = (existingPending?.gift_count ?? 0) + giftCount;

      await ctx.sb.from("pending_gifts").upsert(
        {
          room_id: ctx.room.id,
          sender_key: sKey,
          sender,
          diamonds: newDiamonds,
          gift_count: newCount,
          last_gift_name: giftName,
          last_gift_icon_url: g.giftIconUrl ?? null,
          updated_at: now,
        },
        { onConflict: "room_id,sender_key" },
      );

      const rec: GiftBumpRecord = {
        id: crypto.randomUUID(),
        timestamp: now,
        sender,
        giftName,
        giftCount,
        unitDiamonds,
        totalDiamonds,
        gameTitle: null,
        applied: false,
        simulated,
      };
      ctx.gifts.unshift(rec);
      await ctx.sb.from("gift_bumps").insert({
        id: rec.id,
        room_id: ctx.room.id,
        timestamp_ms: now,
        sender,
        gift_name: giftName,
        gift_count: giftCount,
        unit_diamonds: unitDiamonds,
        total_diamonds: totalDiamonds,
        game_title: null,
        applied: false,
        simulated,
      });

      chatEvents.push(
        makeChatEvent("gift", chatText, {
          user: sender,
          note: `Waiting for ${ctx.settings.playCommand} — ${newDiamonds.toLocaleString()} 💎 boost ready!`,
          simulated,
        }),
      );
      sound = "gift";
      resultTag = "pending";
      break;
    }

    case "add_game": {
      const q = (action.query || "").trim();
      if (!q) throw new Error("Game name or Roblox URL is required.");
      const uniqueId = normalizeHandle(action.username || "streamer") || "streamer";
      const enq = await enqueueItem(q, { userId: `manual:${uniqueId}`, uniqueId, nickname: uniqueId }, false);
      resultTag = enq.action;
      if (enq.action === "duplicate_game") {
        throw new Error("That game is already active or in the queue.");
      }
      break;
    }

    case "activate": {
      const res = await activateQueueItem(ctx, action.id, chatEvents);
      sound = res.sound;
      break;
    }

    case "next": {
      if (ctx.active) {
        await archiveActiveItem(ctx, chatEvents);
      }
      if (ctx.queue.length > 0) {
        const res = await activateQueueItem(ctx, ctx.queue[0].id, chatEvents);
        sound = res.sound;
      }
      break;
    }

    case "confirm": {
      if (ctx.active && (ctx.active.status === "waiting_here" || ctx.active.status === "timed_out")) {
        const now = Date.now();
        ctx.active.status = "playing";
        ctx.active.confirmedAt = now;
        delete ctx.active.timerEndsAt;
        await ctx.sb
          .from("queue_items")
          .update({ status: "playing", confirmed_at: now, timer_ends_at: null })
          .eq("id", ctx.active.id)
          .eq("room_id", ctx.room.id);
        chatEvents.push(
          makeChatEvent(
            "system",
            `Manually confirmed "${ctx.active.displayTitle}" (@${ctx.active.submitter.uniqueId}).`,
          ),
        );
        sound = "confirm";
      }
      break;
    }

    case "retry": {
      if (ctx.active) {
        const now = Date.now();
        const durationSec = ctx.settings.confirmSeconds;
        ctx.active.status = "waiting_here";
        ctx.active.activatedAt = now;
        ctx.active.timerDurationSec = durationSec;
        ctx.active.timerEndsAt = now + durationSec * 1000;
        delete ctx.active.confirmedAt;
        await ctx.sb
          .from("queue_items")
          .update({
            status: "waiting_here",
            activated_at: now,
            timer_duration_sec: durationSec,
            timer_ends_at: ctx.active.timerEndsAt,
            confirmed_at: null,
          })
          .eq("id", ctx.active.id)
          .eq("room_id", ctx.room.id);
        chatEvents.push(
          makeChatEvent(
            "system",
            `Restarted ${durationSec}s timer for @${ctx.active.submitter.uniqueId} ("${ctx.active.displayTitle}").`,
          ),
        );
        sound = "timer_start";
      }
      break;
    }

    case "finish": {
      if (ctx.active) {
        const title = ctx.active.displayTitle;
        await archiveActiveItem(ctx, chatEvents);
        chatEvents.push(makeChatEvent("system", `Finished "${title}".`));
      }
      break;
    }

    case "move_to_back": {
      if (ctx.active) {
        const current = ctx.active;
        ctx.active = null;
        current.status = "queued";
        delete current.activatedAt;
        delete current.timerDurationSec;
        delete current.timerEndsAt;
        delete current.confirmedAt;
        ctx.queue.push(current);
        await ctx.sb
          .from("queue_items")
          .update({
            bucket: "queue",
            status: "queued",
            activated_at: null,
            timer_duration_sec: null,
            timer_ends_at: null,
            confirmed_at: null,
          })
          .eq("id", current.id)
          .eq("room_id", ctx.room.id);
        await persistQueueOrder(ctx);
        chatEvents.push(makeChatEvent("system", `Moved "${current.displayTitle}" to the back of the queue.`));
        if (action.advance !== false && ctx.queue.length > 0 && ctx.queue[0].id !== current.id) {
          const res = await activateQueueItem(ctx, ctx.queue[0].id, chatEvents);
          sound = res.sound;
        }
      }
      break;
    }

    case "move_queued": {
      const idx = ctx.queue.findIndex((q) => q.id === action.id);
      if (idx !== -1) {
        if (action.direction === "up" && idx > 0) {
          [ctx.queue[idx - 1], ctx.queue[idx]] = [ctx.queue[idx], ctx.queue[idx - 1]];
        } else if (action.direction === "down" && idx < ctx.queue.length - 1) {
          [ctx.queue[idx], ctx.queue[idx + 1]] = [ctx.queue[idx + 1], ctx.queue[idx]];
        } else if (action.direction === "top" && idx > 0) {
          const [m] = ctx.queue.splice(idx, 1);
          ctx.queue.unshift(m);
        }
        await persistQueueOrder(ctx);
      }
      break;
    }

    case "remove_queued": {
      const idx = ctx.queue.findIndex((q) => q.id === action.id);
      if (idx !== -1) {
        ctx.queue.splice(idx, 1);
        await ctx.sb.from("queue_items").delete().eq("id", action.id).eq("room_id", ctx.room.id);
        await persistQueueOrder(ctx);
      }
      break;
    }

    case "match": {
      const target =
        ctx.active?.id === action.id ? ctx.active : ctx.queue.find((q) => q.id === action.id) ?? null;
      if (target) {
        target.manualMatch = true;
        if (action.game) {
          target.robloxGame = action.game;
          target.displayTitle = action.game.name;
          target.lookupStatus = "matched";
          delete target.urlRequestedAt;
        } else {
          target.robloxGame = null;
          target.displayTitle = target.rawQuery;
          target.lookupStatus = "unmatched";
        }
        await ctx.sb
          .from("queue_items")
          .update({
            manual_match: true,
            roblox_game: target.robloxGame,
            display_title: target.displayTitle,
            lookup_status: target.lookupStatus,
            url_requested_at: target.urlRequestedAt ?? null,
          })
          .eq("id", target.id)
          .eq("room_id", ctx.room.id);

        for (const rec of ctx.gifts) {
          if (rec.gameItemId === target.id) {
            rec.gameTitle = target.displayTitle;
            await ctx.sb
              .from("gift_bumps")
              .update({ game_title: target.displayTitle })
              .eq("id", rec.id)
              .eq("room_id", ctx.room.id);
          }
        }
      }
      break;
    }

    case "ask_url": {
      const target =
        ctx.active?.id === action.id ? ctx.active : ctx.queue.find((q) => q.id === action.id) ?? null;
      if (target) {
        const now = Date.now();
        target.urlRequestedAt = now;
        await ctx.sb
          .from("queue_items")
          .update({ url_requested_at: now })
          .eq("id", target.id)
          .eq("room_id", ctx.room.id);
        promptText = `@${target.submitter.uniqueId} I couldn't find "${target.rawQuery}" on Roblox — please paste the Roblox URL, Place/Experience ID, or reply with "${ctx.settings.playCommand} Game Name - Creator" in chat!`;
        chatEvents.push(
          makeChatEvent(
            "system",
            `Asked @${target.submitter.uniqueId} for Roblox URL / ID for "${target.rawQuery}" (shown on overlay).`,
          ),
        );
      }
      break;
    }

    case "requeue_history": {
      const old = ctx.history.find((h) => h.id === action.id);
      if (old) {
        const dup =
          (ctx.active && isSameGameEntry(old, ctx.active)) || ctx.queue.some((q) => isSameGameEntry(old, q));
        if (dup) throw new Error("That game is already active or in the queue.");
        const now = Date.now();
        const item: QueueItem = {
          ...old,
          id: crypto.randomUUID(),
          status: "queued",
          addedAt: now,
          activatedAt: undefined,
          timerDurationSec: undefined,
          timerEndsAt: undefined,
          confirmedAt: undefined,
          finishedAt: undefined,
        };
        ctx.queue.push(item);
        await ctx.sb.from("queue_items").insert({
          id: item.id,
          room_id: ctx.room.id,
          bucket: "queue",
          position: ctx.queue.length - 1,
          status: "queued",
          raw_query: item.rawQuery,
          display_title: item.displayTitle,
          submitter: item.submitter,
          lookup_status: item.lookupStatus === "loading" ? "unmatched" : item.lookupStatus,
          roblox_game: item.robloxGame,
          candidates: item.candidates,
          manual_match: Boolean(item.manualMatch),
          featured: Boolean(item.featured),
          auto_confirm_here: Boolean(item.autoConfirmHere),
          added_at: now,
        });
        sound = "enqueue";
      }
      break;
    }

    case "pause": {
      const nextPaused = typeof action.paused === "boolean" ? action.paused : !ctx.settings.queuePaused;
      ctx.settings = sanitizeSettings({
        ...ctx.settings,
        queuePaused: nextPaused,
        ...(action.note !== undefined ? { queuePauseNote: action.note } : {}),
      });
      chatEvents.push(
        makeChatEvent(
          "system",
          nextPaused
            ? `Queue paused — new ${ctx.settings.playCommand} entries are closed.`
            : "Queue resumed — viewers can submit games again!",
        ),
      );
      break;
    }

    case "clear": {
      if (action.scope === "queue" || action.scope === "all") {
        ctx.queue = [];
        await ctx.sb.from("queue_items").delete().eq("room_id", ctx.room.id).eq("bucket", "queue");
      }
      if (action.scope === "history" || action.scope === "all") {
        ctx.history = [];
        await ctx.sb.from("queue_items").delete().eq("room_id", ctx.room.id).eq("bucket", "history");
      }
      if (action.scope === "all") {
        ctx.active = null;
        ctx.gifts = [];
        await ctx.sb.from("queue_items").delete().eq("room_id", ctx.room.id).eq("bucket", "active");
        await ctx.sb.from("gift_bumps").delete().eq("room_id", ctx.room.id);
        await ctx.sb.from("pending_gifts").delete().eq("room_id", ctx.room.id);
      }
      break;
    }

    case "clear_gifts": {
      ctx.gifts = [];
      await ctx.sb.from("gift_bumps").delete().eq("room_id", ctx.room.id);
      await ctx.sb.from("pending_gifts").delete().eq("room_id", ctx.room.id);
      break;
    }

    case "settings": {
      ctx.settings = sanitizeSettings({ ...ctx.settings, ...action.patch });
      if (ctx.settings.tiktokUsername && ctx.tiktok.state === "disconnected") {
        ctx.tiktok.username = ctx.settings.tiktokUsername;
      }
      break;
    }

    case "tiktok_status": {
      ctx.tiktok = {
        state: action.status.state,
        username: normalizeHandle(action.status.username || ctx.settings.tiktokUsername || ""),
        ...(typeof action.status.viewerCount === "number" ? { viewerCount: action.status.viewerCount } : {}),
        ...(action.status.error ? { error: action.status.error } : {}),
      };
      if (ctx.tiktok.username) {
        ctx.settings.tiktokUsername = ctx.tiktok.username;
      }
      break;
    }

    case "expire_check": {
      // Handled above; if autoAdvanceOnTimeout is on and active just timed out, advance!
      if (ctx.active?.status === "timed_out" && ctx.settings.autoAdvanceOnTimeout && ctx.queue.length > 0) {
        await archiveActiveItem(ctx, chatEvents, "skipped");
        const res = await activateQueueItem(ctx, ctx.queue[0].id, chatEvents);
        sound = res.sound;
      }
      break;
    }
  }

  await touchRoom(ctx);
  const snapshot = buildSnapshot(ctx);
  await pushBroadcast(ctx.room.public_id, snapshot, { sound, chatEvents });

  return {
    ok: true,
    result: resultTag,
    promptText,
    queuePosition,
    snapshot,
    chatEvents,
    sound,
  };
}
