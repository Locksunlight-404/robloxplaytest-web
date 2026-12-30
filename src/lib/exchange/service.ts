import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { searchRobloxGames } from "@/lib/online/roblox";
import { createAdminSupabase, hashSecret } from "@/lib/online/supabase";
import {
  fetchRobloxUserPublicGames,
  lookupRobloxUserByUsername,
} from "./robloxVerify";
import {
  DAILY_PLAYTEST_CAP,
  DIAGNOSTIC_TAGS,
  EXCHANGE_GENRES,
  MAX_SCREENSHOT_BYTES,
  MIN_ACCOUNT_AGE_DAYS,
  PLAYTEST_DURATION_SEC,
  POINTS_PER_PLAYTEST,
  POINTS_PER_TESTER_SLOT,
  REFERRAL_BONUS_POINTS,
  STARTER_BONUS_POINTS,
  STREAK_BONUS_DAYS,
  STREAM_READY_THRESHOLD,
  type ExchangeGameDTO,
  type ExchangeOverviewDTO,
  type ExchangePlaytestDTO,
  type ExchangeProfileDTO,
} from "./types";

export const EXCHANGE_COOKIE_NAME = "rpx_session";

function getServerAdminSecret(): string {
  const secret = (process.env.ADMIN_SECRET ?? "").trim();
  if (!secret) {
    throw new Error("Server ADMIN_SECRET is not configured.");
  }
  return secret;
}

function getExchangeDb() {
  return createAdminSupabase(getServerAdminSecret());
}

function generateBioCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "RPX-";
  const bytes = crypto.randomBytes(5);
  for (let i = 0; i < 5; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function generateReferralCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = crypto.randomBytes(7);
  for (let i = 0; i < 7; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(passcode, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPasscode(passcode: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = crypto.scryptSync(passcode, salt, keyBuf.length);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

interface ProfileRow {
  id: string;
  roblox_user_id: number;
  roblox_username: string;
  display_name: string;
  avatar_url: string | null;
  account_created_at: string;
  bio_verified: boolean;
  owner_verified: boolean;
  passcode_hash: string | null;
  pending_bio_code: string | null;
  pending_bio_expires_at: string | null;
  session_token_hash: string | null;
  qa_points: number;
  completed_playtests: number;
  helpful_count: number;
  flagged_count: number;
  streak_days: number;
  last_playtest_date: string | null;
  cooldown_until: string | null;
  referral_code: string;
  referred_by_profile_id: string | null;
  referral_rewarded: boolean;
}

interface GameRow {
  id: string;
  owner_profile_id: string | null;
  place_id: number;
  universe_id: number;
  title: string;
  creator_name: string;
  icon_url: string | null;
  genre: string;
  pitch: string;
  focus_prompt: string;
  owner_check_question: string | null;
  is_founder_seed: boolean;
  credits_remaining: number;
  verified_playtests: number;
  stream_ready: boolean;
  active: boolean;
  created_at: string;
}

interface PlaytestRow {
  id: string;
  game_id: string;
  tester_profile_id: string;
  status: "active" | "submitted" | "approved" | "flagged" | "abandoned";
  started_at: string;
  unlock_at: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  screenshot_data_url: string | null;
  tags: string[];
  hook_note: string | null;
  fix_note: string | null;
  owner_check_answer: string | null;
  owner_rating: "helpful" | "low_effort" | null;
  owner_reply: string | null;
  points_awarded: number;
  created_at: string;
}

function mapGame(row: GameRow): ExchangeGameDTO {
  return {
    id: row.id,
    ownerProfileId: row.owner_profile_id,
    placeId: Number(row.place_id),
    universeId: Number(row.universe_id),
    title: row.title,
    creatorName: row.creator_name,
    iconUrl: row.icon_url,
    genre: row.genre,
    pitch: row.pitch,
    focusPrompt: row.focus_prompt,
    ownerCheckQuestion: row.owner_check_question,
    isFounderSeed: Boolean(row.is_founder_seed),
    creditsRemaining: Number(row.credits_remaining),
    verifiedPlaytests: Number(row.verified_playtests),
    streamReady: Boolean(row.stream_ready),
    active: Boolean(row.active),
    robloxUrl: `https://www.roblox.com/games/${row.place_id}`,
    createdAt: row.created_at,
  };
}

function mapProfile(row: ProfileRow, dailyCompletedCount: number): ExchangeProfileDTO {
  return {
    id: row.id,
    robloxUserId: Number(row.roblox_user_id),
    robloxUsername: row.roblox_username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    bioVerified: Boolean(row.bio_verified),
    ownerVerified: Boolean(row.owner_verified),
    qaPoints: Number(row.qa_points),
    completedPlaytests: Number(row.completed_playtests),
    helpfulCount: Number(row.helpful_count),
    flaggedCount: Number(row.flagged_count),
    streakDays: Number(row.streak_days),
    cooldownUntil: row.cooldown_until,
    referralCode: row.referral_code,
    dailyCompletedCount,
    dailyCap: DAILY_PLAYTEST_CAP,
    trustedTester: Number(row.helpful_count) >= 3 && Number(row.flagged_count) === 0,
  };
}

function mapPlaytest(
  row: PlaytestRow,
  game: GameRow | undefined,
  tester?: ProfileRow,
  includeScreenshot = false,
): ExchangePlaytestDTO {
  const placeId = game ? Number(game.place_id) : 0;
  return {
    id: row.id,
    gameId: row.game_id,
    gameTitle: game?.title ?? "Roblox Experience",
    gameIconUrl: game?.icon_url ?? null,
    gamePlaceId: placeId,
    gameRobloxUrl: placeId ? `https://www.roblox.com/games/${placeId}` : "https://www.roblox.com",
    gameFocusPrompt: game?.focus_prompt ?? "",
    gameOwnerCheckQuestion: game?.owner_check_question ?? null,
    testerUsername: tester?.roblox_username,
    testerAvatarUrl: tester?.avatar_url ?? null,
    testerTrusted: tester
      ? Number(tester.helpful_count) >= 3 && Number(tester.flagged_count) === 0
      : undefined,
    status: row.status,
    startedAt: row.started_at,
    unlockAt: row.unlock_at,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    screenshotDataUrl: includeScreenshot ? row.screenshot_data_url : null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    hookNote: row.hook_note,
    fixNote: row.fix_note,
    ownerCheckAnswer: row.owner_check_answer,
    ownerRating: row.owner_rating,
    ownerReply: row.owner_reply,
    pointsAwarded: Number(row.points_awarded),
  };
}

export async function getSessionProfileRow(req: NextRequest): Promise<ProfileRow | null> {
  const rawToken = req.cookies.get(EXCHANGE_COOKIE_NAME)?.value?.trim();
  if (!rawToken || rawToken.length < 24) return null;

  const sb = getExchangeDb();
  const tokenHash = hashSecret(rawToken);
  const { data } = await sb
    .from("exchange_profiles")
    .select("*")
    .eq("session_token_hash", tokenHash)
    .eq("bio_verified", true)
    .maybeSingle();

  return (data as ProfileRow | null) ?? null;
}

async function getDailyPlaytestCount(profileId: string): Promise<number> {
  const sb = getExchangeDb();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await sb
    .from("exchange_playtests")
    .select("id", { count: "exact", head: true })
    .eq("tester_profile_id", profileId)
    .in("status", ["submitted", "approved"])
    .gte("submitted_at", since);
  return count ?? 0;
}

async function autoApproveStaleReports(): Promise<void> {
  const sb = getExchangeDb();
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  await sb
    .from("exchange_playtests")
    .update({ status: "approved", reviewed_at: new Date().toISOString() })
    .eq("status", "submitted")
    .lt("submitted_at", cutoff);
}

export async function signInWithRobloxPasscode(
  rawUsername: string,
  rawPasscode: string,
  rawReferralCode?: string,
) {
  const passcode = (rawPasscode ?? "").trim();
  if (passcode.length < 6) {
    throw new Error("Choose a passcode of at least 6 characters.");
  }

  const user = await lookupRobloxUserByUsername(rawUsername);
  if (!user) {
    throw new Error("Could not find that Roblox username. Check the spelling and try again.");
  }
  if (user.isBanned) {
    throw new Error("This Roblox account is currently restricted and cannot join.");
  }

  const createdMs = Date.parse(user.created);
  const ageDays = Number.isFinite(createdMs) ? (Date.now() - createdMs) / (1000 * 60 * 60 * 24) : 0;
  if (ageDays < MIN_ACCOUNT_AGE_DAYS) {
    throw new Error(
      `Roblox accounts must be at least ${MIN_ACCOUNT_AGE_DAYS} days old to prevent alt-account farming.`,
    );
  }

  const sb = getExchangeDb();
  const rawSessionToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSecret(rawSessionToken);
  const nowIso = new Date().toISOString();

  const { data: existing } = await sb
    .from("exchange_profiles")
    .select("*")
    .eq("roblox_user_id", user.id)
    .maybeSingle();

  let savedRow: ProfileRow | null = null;

  if (existing) {
    const row = existing as ProfileRow;
    if (row.passcode_hash) {
      if (!verifyPasscode(passcode, row.passcode_hash)) {
        throw new Error(
          `Incorrect passcode for @${user.name}. If you own this Roblox account and forgot your passcode, use 'Verify Ownership / Reset' to reset it.`,
        );
      }
      const { data: updated, error } = await sb
        .from("exchange_profiles")
        .update({
          roblox_username: user.name,
          display_name: user.displayName,
          avatar_url: user.avatarUrl,
          bio_verified: true,
          pending_bio_code: null,
          pending_bio_expires_at: null,
          session_token_hash: tokenHash,
          updated_at: nowIso,
        })
        .eq("id", row.id)
        .select("*")
        .single();
      if (error || !updated) {
        throw new Error("Could not sign in right now. Please try again.");
      }
      savedRow = updated as ProfileRow;
    } else {
      const { data: updated, error } = await sb
        .from("exchange_profiles")
        .update({
          roblox_username: user.name,
          display_name: user.displayName,
          avatar_url: user.avatarUrl,
          passcode_hash: hashPasscode(passcode),
          bio_verified: true,
          pending_bio_code: null,
          pending_bio_expires_at: null,
          session_token_hash: tokenHash,
          updated_at: nowIso,
        })
        .eq("id", row.id)
        .select("*")
        .single();
      if (error || !updated) {
        throw new Error("Could not finish setting up your passcode. Please try again.");
      }
      savedRow = updated as ProfileRow;
    }
  } else {
    let referredById: string | null = null;
    const refClean = (rawReferralCode ?? "").trim().toUpperCase();
    if (refClean) {
      const { data: referrer } = await sb
        .from("exchange_profiles")
        .select("id")
        .eq("referral_code", refClean)
        .maybeSingle();
      if (referrer?.id) referredById = referrer.id as string;
    }

    const { data: inserted, error } = await sb
      .from("exchange_profiles")
      .insert({
        roblox_user_id: user.id,
        roblox_username: user.name,
        display_name: user.displayName,
        avatar_url: user.avatarUrl,
        account_created_at: user.created,
        bio_verified: true,
        owner_verified: false,
        passcode_hash: hashPasscode(passcode),
        session_token_hash: tokenHash,
        referral_code: generateReferralCode(),
        referred_by_profile_id: referredById,
      })
      .select("*")
      .single();

    if (error || !inserted) {
      throw new Error(`Could not create profile: ${error?.message || "unknown error"}`);
    }
    savedRow = inserted as ProfileRow;
  }

  const dailyCount = await getDailyPlaytestCount(savedRow.id);
  return {
    sessionToken: rawSessionToken,
    profile: mapProfile(savedRow, dailyCount),
  };
}

export async function startGameOwnershipVerification(rawUsername: string, rawReferralCode?: string) {
  const user = await lookupRobloxUserByUsername(rawUsername);
  if (!user) {
    throw new Error("Could not find that Roblox username. Check the spelling and try again.");
  }
  if (user.isBanned) {
    throw new Error("This Roblox account is currently restricted and cannot join.");
  }

  const createdMs = Date.parse(user.created);
  const ageDays = Number.isFinite(createdMs) ? (Date.now() - createdMs) / (1000 * 60 * 60 * 24) : 0;
  if (ageDays < MIN_ACCOUNT_AGE_DAYS) {
    throw new Error(
      `Roblox accounts must be at least ${MIN_ACCOUNT_AGE_DAYS} days old to prevent alt-account farming.`,
    );
  }

  const games = await fetchRobloxUserPublicGames(user.id);
  if (games.length === 0) {
    throw new Error(
      `No public Roblox experiences found on @${user.name}. Use Quick Sign In instead, or publish any place first.`,
    );
  }

  const sb = getExchangeDb();
  const bioCode = generateBioCode();
  const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();

  const { data: existing } = await sb
    .from("exchange_profiles")
    .select("*")
    .eq("roblox_user_id", user.id)
    .maybeSingle();

  if (existing) {
    await sb
      .from("exchange_profiles")
      .update({
        roblox_username: user.name,
        display_name: user.displayName,
        avatar_url: user.avatarUrl,
        pending_bio_code: bioCode,
        pending_bio_expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    let referredById: string | null = null;
    const refClean = (rawReferralCode ?? "").trim().toUpperCase();
    if (refClean) {
      const { data: referrer } = await sb
        .from("exchange_profiles")
        .select("id")
        .eq("referral_code", refClean)
        .maybeSingle();
      if (referrer?.id) referredById = referrer.id as string;
    }

    const { error } = await sb.from("exchange_profiles").insert({
      roblox_user_id: user.id,
      roblox_username: user.name,
      display_name: user.displayName,
      avatar_url: user.avatarUrl,
      account_created_at: user.created,
      bio_verified: false,
      owner_verified: false,
      pending_bio_code: bioCode,
      pending_bio_expires_at: expiresAt,
      referral_code: generateReferralCode(),
      referred_by_profile_id: referredById,
    });
    if (error) {
      throw new Error(`Could not start verification: ${error.message}`);
    }
  }

  return {
    robloxUserId: user.id,
    robloxUsername: user.name,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    bioCode,
    expiresAt,
    sampleGames: games.slice(0, 3).map((g) => ({
      id: g.id,
      name: g.name,
      rootPlaceId: g.rootPlaceId,
    })),
  };
}

export async function completeGameOwnershipVerification(
  robloxUserId: number,
  rawNewPasscode?: string,
) {
  if (!Number.isSafeInteger(robloxUserId) || robloxUserId <= 0) {
    throw new Error("Invalid Roblox user ID.");
  }

  const newPasscode = (rawNewPasscode ?? "").trim();
  if (newPasscode.length > 0 && newPasscode.length < 6) {
    throw new Error("New passcode must be at least 6 characters (or leave blank to keep current).");
  }

  const sb = getExchangeDb();
  const { data: profile } = await sb
    .from("exchange_profiles")
    .select("*")
    .eq("roblox_user_id", robloxUserId)
    .maybeSingle();

  const row = profile as ProfileRow | null;
  if (!row || !row.pending_bio_code) {
    throw new Error("No verification code is pending for this account. Please start again.");
  }
  if (row.pending_bio_expires_at && Date.parse(row.pending_bio_expires_at) < Date.now()) {
    throw new Error("Verification code expired. Request a fresh code and try again.");
  }

  const games = await fetchRobloxUserPublicGames(robloxUserId);
  if (games.length === 0) {
    throw new Error(
      `No public Roblox experiences found on @${row.roblox_username}. Publish a place or use Quick Sign In.`,
    );
  }

  const codeUpper = row.pending_bio_code.toUpperCase();
  const matchedGame = games.find((g) => g.description.toUpperCase().includes(codeUpper));
  if (!matchedGame) {
    const checkedNames = games
      .slice(0, 3)
      .map((g) => `"${g.name}"`)
      .join(", ");
    throw new Error(
      `Checked public game descriptions (${checkedNames}) for "${row.pending_bio_code}". Paste the code at the bottom of one of your game descriptions, save it on Roblox, then click Verify again.`,
    );
  }

  const rawSessionToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSecret(rawSessionToken);

  const updateFields: Record<string, unknown> = {
    bio_verified: true,
    owner_verified: true,
    pending_bio_code: null,
    pending_bio_expires_at: null,
    session_token_hash: tokenHash,
    updated_at: new Date().toISOString(),
  };
  if (newPasscode.length >= 6) {
    updateFields.passcode_hash = hashPasscode(newPasscode);
  }

  const { data: updated, error } = await sb
    .from("exchange_profiles")
    .update(updateFields)
    .eq("id", row.id)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error("Failed to complete verification.");
  }

  const dailyCount = await getDailyPlaytestCount(row.id);
  return {
    sessionToken: rawSessionToken,
    profile: mapProfile(updated as ProfileRow, dailyCount),
    matchedGameName: matchedGame.name,
  };
}

export { startGameOwnershipVerification as startBioVerification };
export { completeGameOwnershipVerification as completeBioVerification };

export async function getExchangeOverview(
  profileRow: ProfileRow | null,
  genreFilter?: string,
): Promise<ExchangeOverviewDTO> {
  await autoApproveStaleReports();
  const sb = getExchangeDb();

  const [gamesRes, totalVerifiedRes, creatorsCountRes] = await Promise.all([
    sb
      .from("exchange_games")
      .select("*")
      .eq("active", true)
      .order("is_founder_seed", { ascending: false })
      .order("credits_remaining", { ascending: false })
      .order("verified_playtests", { ascending: true })
      .limit(100),
    sb
      .from("exchange_playtests")
      .select("id", { count: "exact", head: true })
      .in("status", ["submitted", "approved"]),
    sb
      .from("exchange_profiles")
      .select("id", { count: "exact", head: true })
      .eq("bio_verified", true),
  ]);

  const allGames = ((gamesRes.data ?? []) as GameRow[]);
  const gameMap = new Map<string, GameRow>();
  for (const g of allGames) gameMap.set(g.id, g);

  const streamReadySpotlight = allGames
    .filter((g) => g.stream_ready)
    .sort((a, b) => b.verified_playtests - a.verified_playtests)
    .slice(0, 8)
    .map(mapGame);

  let profileDTO: ExchangeProfileDTO | null = null;
  let activeSession: ExchangePlaytestDTO | null = null;
  let myGames: ExchangeGameDTO[] = [];
  let incomingReports: ExchangePlaytestDTO[] = [];
  let myPastPlaytests: ExchangePlaytestDTO[] = [];
  const excludedGameIds = new Set<string>();
  const excludedOwnerIds = new Set<string>();

  if (profileRow) {
    const dailyCount = await getDailyPlaytestCount(profileRow.id);
    profileDTO = mapProfile(profileRow, dailyCount);

    const myGameRows = allGames.filter((g) => g.owner_profile_id === profileRow.id);
    myGames = myGameRows.map(mapGame);
    for (const mg of myGameRows) excludedGameIds.add(mg.id);

    const [myPlaytestsRes, incomingRes] = await Promise.all([
      sb
        .from("exchange_playtests")
        .select("*")
        .eq("tester_profile_id", profileRow.id)
        .order("created_at", { ascending: false })
        .limit(30),
      myGameRows.length > 0
        ? sb
            .from("exchange_playtests")
            .select("*")
            .in(
              "game_id",
              myGameRows.map((g) => g.id),
            )
            .in("status", ["submitted", "approved", "flagged"])
            .order("submitted_at", { ascending: false })
            .limit(40)
        : Promise.resolve({ data: [] }),
    ]);

    const myPlaytestRows = (myPlaytestsRes.data ?? []) as PlaytestRow[];
    for (const pt of myPlaytestRows) {
      if (pt.status === "active") {
        activeSession = mapPlaytest(pt, gameMap.get(pt.game_id), profileRow, false);
      }
      if (pt.status === "active" || pt.status === "submitted" || pt.status === "approved") {
        excludedGameIds.add(pt.game_id);
      }
    }

    myPastPlaytests = myPlaytestRows
      .filter((pt) => pt.status !== "active")
      .slice(0, 12)
      .map((pt) => mapPlaytest(pt, gameMap.get(pt.game_id), profileRow, false));

    const incomingRows = (incomingRes.data ?? []) as PlaytestRow[];
    // Anti-collusion: ban direct A <-> B swaps by excluding owners who already tested my games!
    const testerIds = Array.from(new Set(incomingRows.map((r) => r.tester_profile_id)));
    for (const tid of testerIds) excludedOwnerIds.add(tid);

    const testerMap = new Map<string, ProfileRow>();
    if (testerIds.length > 0) {
      const { data: testers } = await sb
        .from("exchange_profiles")
        .select("*")
        .in("id", testerIds);
      for (const t of (testers ?? []) as ProfileRow[]) {
        testerMap.set(t.id, t);
      }
    }

    incomingReports = incomingRows.map((r) =>
      mapPlaytest(r, gameMap.get(r.game_id), testerMap.get(r.tester_profile_id), true),
    );
  }

  const cleanGenre =
    genreFilter && (EXCHANGE_GENRES as readonly string[]).includes(genreFilter) ? genreFilter : "All";

  const poolGames = allGames
    .filter((g) => {
      if (g.credits_remaining <= 0) return false;
      if (excludedGameIds.has(g.id)) return false;
      if (g.owner_profile_id && excludedOwnerIds.has(g.owner_profile_id)) return false;
      if (cleanGenre !== "All" && g.genre !== cleanGenre) return false;
      return true;
    })
    .map(mapGame);

  return {
    serverNow: new Date().toISOString(),
    profile: profileDTO,
    stats: {
      totalVerifiedPlaytests: totalVerifiedRes.count ?? 0,
      totalActiveGames: allGames.filter((g) => g.credits_remaining > 0).length,
      streamReadyGames: allGames.filter((g) => g.stream_ready).length,
      verifiedCreators: creatorsCountRes.count ?? 0,
    },
    activeSession,
    poolGames,
    streamReadySpotlight,
    myGames,
    incomingReports,
    myPastPlaytests,
  };
}

export async function startPlaytestSession(profileRow: ProfileRow, gameId: string) {
  const sb = getExchangeDb();

  if (profileRow.cooldown_until && Date.parse(profileRow.cooldown_until) > Date.now()) {
    throw new Error("Your account is on a temporary QA quality cooldown. Please try again later.");
  }

  const dailyCount = await getDailyPlaytestCount(profileRow.id);
  if (dailyCount >= DAILY_PLAYTEST_CAP) {
    throw new Error(
      `You reached today's cap of ${DAILY_PLAYTEST_CAP} verified playtests. Come back tomorrow to keep sessions high-quality!`,
    );
  }

  const { data: activeExisting } = await sb
    .from("exchange_playtests")
    .select("id")
    .eq("tester_profile_id", profileRow.id)
    .eq("status", "active")
    .maybeSingle();

  if (activeExisting) {
    throw new Error("You already have an active playtest session running. Finish or cancel it first.");
  }

  const { data: gameData } = await sb
    .from("exchange_games")
    .select("*")
    .eq("id", gameId)
    .eq("active", true)
    .maybeSingle();

  const game = gameData as GameRow | null;
  if (!game) throw new Error("That game is no longer available in the pool.");
  if (game.credits_remaining <= 0) throw new Error("That game has no open tester slots right now.");
  if (game.owner_profile_id === profileRow.id) {
    throw new Error("You cannot playtest your own game.");
  }

  // Enforce one-way matching (no direct A <-> B swap)
  if (game.owner_profile_id) {
    const { data: myGameIds } = await sb
      .from("exchange_games")
      .select("id")
      .eq("owner_profile_id", profileRow.id);
    const ids = (myGameIds ?? []).map((x) => x.id as string);
    if (ids.length > 0) {
      const { count } = await sb
        .from("exchange_playtests")
        .select("id", { count: "exact", head: true })
        .eq("tester_profile_id", game.owner_profile_id)
        .in("game_id", ids)
        .in("status", ["active", "submitted", "approved"]);
      if ((count ?? 0) > 0) {
        throw new Error("Direct two-way swaps are blocked to keep feedback unbiased. Pick another game!");
      }
    }
  }

  const now = new Date();
  const unlockAt = new Date(now.getTime() + PLAYTEST_DURATION_SEC * 1000);

  const { data: created, error } = await sb
    .from("exchange_playtests")
    .insert({
      game_id: game.id,
      tester_profile_id: profileRow.id,
      status: "active",
      started_at: now.toISOString(),
      unlock_at: unlockAt.toISOString(),
    })
    .select("*")
    .single();

  if (error || !created) {
    if (error?.code === "23505") {
      throw new Error("You have already playtested this game.");
    }
    throw new Error(error?.message || "Could not start playtest session.");
  }

  return mapPlaytest(created as PlaytestRow, game, profileRow, false);
}

export async function abandonPlaytestSession(profileRow: ProfileRow, sessionId: string) {
  const sb = getExchangeDb();
  const { error } = await sb
    .from("exchange_playtests")
    .update({ status: "abandoned" })
    .eq("id", sessionId)
    .eq("tester_profile_id", profileRow.id)
    .eq("status", "active");

  if (error) throw new Error("Could not cancel playtest session.");
}

export async function submitPlaytestReport(
  profileRow: ProfileRow,
  payload: {
    sessionId: string;
    screenshotDataUrl: string;
    tags: string[];
    hookNote: string;
    fixNote: string;
    ownerCheckAnswer?: string;
  },
) {
  const sb = getExchangeDb();
  const { data: sessionData } = await sb
    .from("exchange_playtests")
    .select("*")
    .eq("id", payload.sessionId)
    .eq("tester_profile_id", profileRow.id)
    .eq("status", "active")
    .maybeSingle();

  const session = sessionData as PlaytestRow | null;
  if (!session) throw new Error("Active playtest session not found.");

  // Server-enforced 8-minute timer lock!
  const unlockMs = Date.parse(session.unlock_at);
  const remainingSec = Math.ceil((unlockMs - Date.now()) / 1000);
  if (remainingSec > 0) {
    const mins = Math.floor(remainingSec / 60);
    const secs = String(remainingSec % 60).padStart(2, "0");
    throw new Error(
      `Playtest report unlocks in ${mins}:${secs}. Spending 8+ minutes in-game protects each creator's Roblox session metrics!`,
    );
  }

  const { data: gameData } = await sb
    .from("exchange_games")
    .select("*")
    .eq("id", session.game_id)
    .maybeSingle();
  const game = gameData as GameRow | null;
  if (!game) throw new Error("Game record not found.");

  // Validate screenshot data URL
  const screenshot = (payload.screenshotDataUrl ?? "").trim();
  if (!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(screenshot)) {
    throw new Error("Please paste or upload an in-game screenshot showing gameplay.");
  }
  if (screenshot.length > MAX_SCREENSHOT_BYTES) {
    throw new Error("Screenshot is too large. Please paste again so it auto-compresses cleanly.");
  }

  // Validate tags & structured feedback
  const validTags = (payload.tags ?? []).filter((t) =>
    (DIAGNOSTIC_TAGS as readonly string[]).includes(t),
  );
  if (validTags.length === 0 || validTags.length > 4) {
    throw new Error("Select 1 to 4 quick diagnostic tags.");
  }

  const hookNote = (payload.hookNote ?? "").trim();
  const fixNote = (payload.fixNote ?? "").trim();
  if (hookNote.length < 15) {
    throw new Error("Write at least 15 characters on what hooked you (real, specific feedback!).");
  }
  if (fixNote.length < 15) {
    throw new Error("Write at least 15 characters on 1 bug or confusing moment.");
  }

  const ownerCheckAnswer = (payload.ownerCheckAnswer ?? "").trim();
  if (game.owner_check_question && ownerCheckAnswer.length < 2) {
    throw new Error("Please answer the creator's quick in-game check question.");
  }

  // Calculate earned QA points (first ever playtest includes +2 starter bonus = 12 pts!)
  const isFirstEver = Number(profileRow.completed_playtests) === 0;
  const earnedPoints = POINTS_PER_PLAYTEST + (isFirstEver ? STARTER_BONUS_POINTS : 0);

  // Calculate streak
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  let nextStreak = Number(profileRow.streak_days);
  if (profileRow.last_playtest_date === today) {
    // unchanged
  } else if (profileRow.last_playtest_date === yesterday) {
    nextStreak += 1;
  } else {
    nextStreak = 1;
  }

  let streakBonusPoints = 0;
  if (nextStreak > 0 && nextStreak % STREAK_BONUS_DAYS === 0 && profileRow.last_playtest_date !== today) {
    streakBonusPoints = POINTS_PER_TESTER_SLOT;
  }

  const nowIso = new Date().toISOString();
  const { error: ptErr } = await sb
    .from("exchange_playtests")
    .update({
      status: "submitted",
      submitted_at: nowIso,
      screenshot_data_url: screenshot,
      tags: validTags,
      hook_note: hookNote.slice(0, 500),
      fix_note: fixNote.slice(0, 500),
      owner_check_answer: ownerCheckAnswer ? ownerCheckAnswer.slice(0, 240) : null,
      points_awarded: earnedPoints + streakBonusPoints,
    })
    .eq("id", session.id)
    .eq("status", "active");

  if (ptErr) {
    throw new Error("Could not save playtest report.");
  }

  const nextCompleted = Number(profileRow.completed_playtests) + 1;
  const nextPoints = Number(profileRow.qa_points) + earnedPoints + streakBonusPoints;

  await sb
    .from("exchange_profiles")
    .update({
      qa_points: nextPoints,
      completed_playtests: nextCompleted,
      streak_days: nextStreak,
      last_playtest_date: today,
      updated_at: nowIso,
    })
    .eq("id", profileRow.id);

  // Update game verified count & consume 1 tester slot credit
  const nextVerified = Number(game.verified_playtests) + 1;
  const nextCredits = Math.max(0, Number(game.credits_remaining) - 1);
  await sb
    .from("exchange_games")
    .update({
      verified_playtests: nextVerified,
      credits_remaining: nextCredits,
      stream_ready: game.stream_ready || nextVerified >= STREAM_READY_THRESHOLD,
      updated_at: nowIso,
    })
    .eq("id", game.id);

  // Referral bounty: when referred dev finishes their 2nd verified playtest, reward referrer +12 pts!
  if (
    nextCompleted >= 2 &&
    profileRow.referred_by_profile_id &&
    !profileRow.referral_rewarded
  ) {
    const { data: refRow } = await sb
      .from("exchange_profiles")
      .select("id, qa_points")
      .eq("id", profileRow.referred_by_profile_id)
      .maybeSingle();

    if (refRow) {
      await Promise.all([
        sb
          .from("exchange_profiles")
          .update({
            qa_points: Number(refRow.qa_points) + REFERRAL_BONUS_POINTS,
            updated_at: nowIso,
          })
          .eq("id", refRow.id),
        sb
          .from("exchange_profiles")
          .update({ referral_rewarded: true, updated_at: nowIso })
          .eq("id", profileRow.id),
      ]);
    }
  }

  return {
    pointsEarned: earnedPoints + streakBonusPoints,
    starterBonusAwarded: isFirstEver,
    streakBonusAwarded: streakBonusPoints > 0,
    totalQaPoints: nextPoints,
  };
}

export async function addOrTopUpExchangeGame(
  profileRow: ProfileRow,
  payload: {
    action: "create" | "topup";
    gameId?: string;
    robloxInput?: string;
    genre?: string;
    pitch?: string;
    focusPrompt?: string;
    ownerCheckQuestion?: string;
    slots?: number;
  },
) {
  const sb = getExchangeDb();
  const slots = Math.max(1, Math.min(20, Math.floor(Number(payload.slots) || 1)));
  const cost = slots * POINTS_PER_TESTER_SLOT;

  if (Number(profileRow.qa_points) < cost) {
    throw new Error(
      `You need ${cost} QA Points for ${slots} tester slot(s) (you currently have ${profileRow.qa_points}). Complete a playtest first!`,
    );
  }

  const nowIso = new Date().toISOString();

  if (payload.action === "topup") {
    const { data: gameData } = await sb
      .from("exchange_games")
      .select("*")
      .eq("id", payload.gameId ?? "")
      .eq("owner_profile_id", profileRow.id)
      .maybeSingle();

    const game = gameData as GameRow | null;
    if (!game) throw new Error("Game not found in your account.");

    await Promise.all([
      sb
        .from("exchange_games")
        .update({
          credits_remaining: Number(game.credits_remaining) + slots,
          active: true,
          updated_at: nowIso,
        })
        .eq("id", game.id),
      sb
        .from("exchange_profiles")
        .update({
          qa_points: Number(profileRow.qa_points) - cost,
          updated_at: nowIso,
        })
        .eq("id", profileRow.id),
    ]);

    return { creditsAdded: slots, remainingPoints: Number(profileRow.qa_points) - cost };
  }

  // Create new game listing
  const robloxInput = (payload.robloxInput ?? "").trim();
  const pitch = (payload.pitch ?? "").trim();
  const focusPrompt = (payload.focusPrompt ?? "").trim();
  const ownerCheckQuestion = (payload.ownerCheckQuestion ?? "").trim();
  const genre =
    payload.genre && (EXCHANGE_GENRES as readonly string[]).includes(payload.genre) && payload.genre !== "All"
      ? payload.genre
      : "Adventure";

  if (!robloxInput) throw new Error("Paste your Roblox game URL or Place ID.");
  if (pitch.length < 10) throw new Error("Add a short 1-line pitch (at least 10 characters).");
  if (focusPrompt.length < 10) {
    throw new Error("Tell testers what to focus on (at least 10 characters).");
  }

  const lookup = await searchRobloxGames(robloxInput);
  const match = lookup.matched;
  if (!match) {
    throw new Error("Could not match that Roblox game. Paste the full roblox.com/games/... URL or Place ID.");
  }

  const { data: dup } = await sb
    .from("exchange_games")
    .select("id")
    .eq("place_id", match.rootPlaceId)
    .maybeSingle();
  if (dup) {
    throw new Error("This Roblox game is already listed in the Exchange.");
  }

  const { data: created, error } = await sb
    .from("exchange_games")
    .insert({
      owner_profile_id: profileRow.id,
      place_id: match.rootPlaceId,
      universe_id: match.universeId,
      title: match.name,
      creator_name: match.creatorName || profileRow.roblox_username,
      icon_url: match.iconUrl,
      genre,
      pitch: pitch.slice(0, 180),
      focus_prompt: focusPrompt.slice(0, 240),
      owner_check_question: ownerCheckQuestion ? ownerCheckQuestion.slice(0, 160) : null,
      is_founder_seed: false,
      credits_remaining: slots,
      verified_playtests: 0,
      stream_ready: false,
      active: true,
    })
    .select("*")
    .single();

  if (error || !created) {
    throw new Error(error?.message || "Could not list your game.");
  }

  await sb
    .from("exchange_profiles")
    .update({
      qa_points: Number(profileRow.qa_points) - cost,
      updated_at: nowIso,
    })
    .eq("id", profileRow.id);

  return {
    game: mapGame(created as GameRow),
    remainingPoints: Number(profileRow.qa_points) - cost,
  };
}

export async function reviewSubmittedPlaytest(
  ownerProfile: ProfileRow,
  payload: {
    playtestId: string;
    rating: "helpful" | "low_effort";
    reply?: string;
  },
) {
  const sb = getExchangeDb();
  const { data: ptData } = await sb
    .from("exchange_playtests")
    .select("*")
    .eq("id", payload.playtestId)
    .maybeSingle();

  const pt = ptData as PlaytestRow | null;
  if (!pt || pt.status !== "submitted") {
    throw new Error("This report has already been reviewed or is unavailable.");
  }

  const { data: gameData } = await sb
    .from("exchange_games")
    .select("*")
    .eq("id", pt.game_id)
    .eq("owner_profile_id", ownerProfile.id)
    .maybeSingle();

  const game = gameData as GameRow | null;
  if (!game) throw new Error("Only the game owner can review this report.");

  const { data: testerData } = await sb
    .from("exchange_profiles")
    .select("*")
    .eq("id", pt.tester_profile_id)
    .maybeSingle();
  const tester = testerData as ProfileRow | null;

  const nowIso = new Date().toISOString();
  const reply = (payload.reply ?? "").trim().slice(0, 280) || null;

  if (payload.rating === "helpful") {
    await sb
      .from("exchange_playtests")
      .update({
        status: "approved",
        owner_rating: "helpful",
        owner_reply: reply,
        reviewed_at: nowIso,
      })
      .eq("id", pt.id);

    if (tester) {
      await sb
        .from("exchange_profiles")
        .update({
          helpful_count: Number(tester.helpful_count) + 1,
          updated_at: nowIso,
        })
        .eq("id", tester.id);
    }
    return { status: "approved" as const };
  }

  // Flagged as low-effort -> refund owner's slot and apply quality guardrails on tester
  await sb
    .from("exchange_playtests")
    .update({
      status: "flagged",
      owner_rating: "low_effort",
      owner_reply: reply,
      reviewed_at: nowIso,
    })
    .eq("id", pt.id);

  await sb
    .from("exchange_games")
    .update({
      credits_remaining: Number(game.credits_remaining) + 1,
      verified_playtests: Math.max(0, Number(game.verified_playtests) - 1),
      updated_at: nowIso,
    })
    .eq("id", game.id);

  if (tester) {
    const nextFlags = Number(tester.flagged_count) + 1;
    const cooldown =
      nextFlags >= 2 ? new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString() : tester.cooldown_until;
    await sb
      .from("exchange_profiles")
      .update({
        qa_points: Math.max(0, Number(tester.qa_points) - Number(pt.points_awarded)),
        flagged_count: nextFlags,
        cooldown_until: cooldown,
        updated_at: nowIso,
      })
      .eq("id", tester.id);
  }

  return { status: "flagged" as const };
}
