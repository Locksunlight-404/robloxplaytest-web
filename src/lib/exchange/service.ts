import crypto from "node:crypto";
import { promisify } from "node:util";
import type { NextRequest } from "next/server";
import { searchRobloxGames } from "@/lib/online/roblox";
import { createAdminSupabase, hashSecret } from "@/lib/online/supabase";
import {
  checkExperienceDescriptionContainsCode,
  fetchRobloxUniverse,
  fetchRobloxUserPublicGames,
  lookupRobloxUserByUsername,
  type RobloxPublicUser,
  type RobloxUniverse,
} from "./robloxVerify";
import {
  DAILY_PLAYTEST_CAP,
  DIAGNOSTIC_TAGS,
  EXCHANGE_GENRES,
  MAX_SCREENSHOT_BYTES,
  MIN_ACCOUNT_AGE_DAYS,
  MIN_PASSWORD_LENGTH,
  PLAYTEST_DURATION_SEC,
  POINTS_PER_PLAYTEST,
  POINTS_PER_TESTER_SLOT,
  REFERRAL_BONUS_POINTS,
  STARTER_BONUS_POINTS,
  STREAK_BONUS_DAYS,
  STREAM_READY_THRESHOLD,
  type ExchangeCodeDTO,
  type ExchangeGameDTO,
  type ExchangeOverviewDTO,
  type ExchangePlaytestDTO,
  type ExchangeProfileDTO,
} from "./types";

export const EXCHANGE_COOKIE_NAME = "rpx_session";
export const CHALLENGE_COOKIE_NAME = "rpx_challenge";
export const SESSION_TTL_SEC = 90 * 24 * 60 * 60;
export const CHALLENGE_TTL_SEC = 20 * 60;
const PASSWORD_MAX_ATTEMPTS = 5;
const PASSWORD_LOCK_MIN = 15;
const PASSWORD_RESET_WINDOW_MIN = 30;
const scrypt = promisify(crypto.scrypt) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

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

function generateOwnershipCode(): string {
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

interface ProfileRow {
  id: string;
  roblox_user_id: number;
  roblox_username: string;
  display_name: string;
  avatar_url: string | null;
  account_created_at: string;
  bio_verified: boolean;
  owner_verified: boolean;
  claim_locked: boolean;
  passcode_hash: string | null;
  password_failed_count: number;
  password_locked_until: string | null;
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
  ownership_verified: boolean;
  credits_remaining: number;
  verified_playtests: number;
  stream_ready: boolean;
  active: boolean;
  created_at: string;
}

interface ListingDraft {
  genre: string;
  pitch: string;
  focusPrompt: string;
  ownerCheckQuestion: string | null;
  iconUrl: string | null;
}

interface ChallengeRow {
  secret_hash: string;
  purpose: "signin" | "publish";
  profile_id: string;
  roblox_user_id: number;
  universe_id: number;
  place_id: number;
  creator_type: string;
  creator_id: number;
  code: string;
  listing: ListingDraft | null;
  expires_at: string;
  used_at: string | null;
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
    ownershipVerified: Boolean(row.ownership_verified),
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
    hasPassword: hasPassword(row),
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
  const { data: session } = await sb
    .from("exchange_sessions")
    .select("profile_id")
    .eq("token_hash", tokenHash)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (!session) return null;

  const { data } = await sb
    .from("exchange_profiles")
    .select("*")
    .eq("id", session.profile_id)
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

/** Retired passcodes are stored as "disabled", which is never a valid hash. */
function hasPassword(row: ProfileRow): boolean {
  return Boolean(row.passcode_hash?.includes(":"));
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${(await scrypt(password, salt, 64)).toString("hex")}`;
}

async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = await scrypt(password, salt, 64);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

/**
 * Counts the attempt before checking it, so guesses sent at the same time cannot
 * slip past the limit. A game code still works while passwords are locked.
 */
async function checkPassword(row: ProfileRow, password: string): Promise<void> {
  if (!hasPassword(row)) throw new Error("That account has no password. Use a game code instead.");
  const locked = `Too many attempts. Wait ${PASSWORD_LOCK_MIN} minutes, or use a game code instead.`;
  if (row.password_locked_until && Date.parse(row.password_locked_until) > Date.now()) {
    throw new Error(locked);
  }
  const sb = getExchangeDb();
  const attempts = Number(row.password_failed_count) + 1;
  const lockNow = attempts >= PASSWORD_MAX_ATTEMPTS;
  const { data: counted } = await sb
    .from("exchange_profiles")
    .update({
      password_failed_count: lockNow ? 0 : attempts,
      password_locked_until: lockNow
        ? new Date(Date.now() + PASSWORD_LOCK_MIN * 60 * 1000).toISOString()
        : null,
    })
    .eq("id", row.id)
    .eq("password_failed_count", row.password_failed_count)
    .select("id");
  if (counted?.length !== 1) throw new Error("Please wait a moment and try again.");

  if (password.length > 200 || !(await passwordMatches(password, row.passcode_hash ?? ""))) {
    throw new Error(lockNow ? locked : "Wrong password. Try again, or use a game code instead.");
  }
  await sb
    .from("exchange_profiles")
    .update({ password_failed_count: 0, password_locked_until: null })
    .eq("id", row.id);
}

/**
 * Only verified accounts can have a password. Changing one needs the old password,
 * or a sign-in with a game code in the last half hour. Other devices are signed out.
 */
export async function setAccountPassword(
  profileRow: ProfileRow,
  rawToken: string | undefined,
  newPassword: string,
  currentPassword?: string,
) {
  if (!profileRow.owner_verified) throw new Error("Verify one of your own games first.");
  if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > 200) {
    throw new Error(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (newPassword.toLowerCase().includes(profileRow.roblox_username.toLowerCase())) {
    throw new Error("Do not put your username in your password.");
  }

  const sb = getExchangeDb();
  const tokenHash = hashSecret(rawToken ?? "");
  if (hasPassword(profileRow)) {
    const { data: session } = await sb
      .from("exchange_sessions")
      .select("token_hash")
      .eq("token_hash", tokenHash)
      .eq("via_code", true)
      .gt("created_at", new Date(Date.now() - PASSWORD_RESET_WINDOW_MIN * 60 * 1000).toISOString())
      .maybeSingle();
    if (!session) {
      if (!currentPassword) {
        throw new Error("Enter your current password. Forgotten it? Sign out, then sign in with a game code.");
      }
      await checkPassword(profileRow, currentPassword);
    }
  }

  const { data, error } = await sb
    .from("exchange_profiles")
    .update({
      passcode_hash: await hashPassword(newPassword),
      password_failed_count: 0,
      password_locked_until: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", profileRow.id)
    .select("id");
  if (error || data?.length !== 1) throw new Error("Could not save your password. Please try again.");

  await sb
    .from("exchange_sessions")
    .delete()
    .eq("profile_id", profileRow.id)
    .neq("token_hash", tokenHash);
}

async function createSession(profileId: string, viaCode = false): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const { error } = await getExchangeDb()
    .from("exchange_sessions")
    .insert({
      token_hash: hashSecret(token),
      profile_id: profileId,
      via_code: viaCode,
      expires_at: new Date(Date.now() + SESSION_TTL_SEC * 1000).toISOString(),
    });
  if (error) throw new Error("Could not sign in right now. Please try again.");
  return token;
}

/** Signs out this browser only. Other devices keep their own sessions. */
export async function endSession(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  await getExchangeDb().from("exchange_sessions").delete().eq("token_hash", hashSecret(rawToken));
}

async function lookupEligibleUser(rawUsername: string): Promise<RobloxPublicUser> {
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
  return user;
}

/** The one profile for this Roblox user that may only be opened with a game code. */
async function findProtectedProfile(robloxUserId: number): Promise<ProfileRow | null> {
  const { data, error } = await getExchangeDb()
    .from("exchange_profiles")
    .select("*")
    .eq("roblox_user_id", robloxUserId)
    .or("owner_verified.eq.true,claim_locked.eq.true")
    .maybeSingle();
  if (error) throw new Error("Could not check that account right now. Please try again.");
  return (data as ProfileRow | null) ?? null;
}

async function createChallenge(
  purpose: "signin" | "publish",
  profileId: string,
  robloxUserId: number,
  universe: RobloxUniverse,
  listing: ListingDraft | null,
): Promise<{ challengeSecret: string; code: ExchangeCodeDTO }> {
  const sb = getExchangeDb();
  const now = Date.now();
  await sb.from("exchange_challenges").delete().lt("expires_at", new Date(now).toISOString());

  const secret = crypto.randomBytes(32).toString("hex");
  const code = generateOwnershipCode();
  const expiresAt = new Date(now + CHALLENGE_TTL_SEC * 1000).toISOString();
  const { error } = await sb.from("exchange_challenges").insert({
    secret_hash: hashSecret(secret),
    purpose,
    profile_id: profileId,
    roblox_user_id: robloxUserId,
    universe_id: universe.id,
    place_id: universe.rootPlaceId,
    creator_type: universe.creator.type,
    creator_id: universe.creator.id,
    code,
    listing,
    expires_at: expiresAt,
  });
  if (error) throw new Error("Could not create a code right now. Please try again.");

  return {
    challengeSecret: secret,
    code: { code, universeId: universe.id, gameName: universe.name, expiresAt },
  };
}

/**
 * Confirms the code is live on the exact game it was issued for, then uses it up.
 * The secret comes from an HttpOnly cookie, so reading the public code is not enough.
 */
async function redeemChallenge(
  purpose: "signin" | "publish",
  rawSecret: string | undefined,
  profileId?: string,
): Promise<{ challenge: ChallengeRow; universe: RobloxUniverse }> {
  const missing = "This code is not active in this browser. Get a new code and try again.";
  if (!rawSecret) throw new Error(missing);
  const sb = getExchangeDb();
  const { data } = await sb
    .from("exchange_challenges")
    .select("*")
    .eq("secret_hash", hashSecret(rawSecret))
    .eq("purpose", purpose)
    .is("used_at", null)
    .maybeSingle();
  const challenge = data as ChallengeRow | null;
  if (!challenge || (profileId && challenge.profile_id !== profileId)) throw new Error(missing);
  if (Date.parse(challenge.expires_at) <= Date.now()) {
    throw new Error("That code has expired. Get a new code and try again.");
  }

  const universe = await fetchRobloxUniverse(Number(challenge.universe_id));
  if (!universe) throw new Error("Could not reach Roblox to check your game. Please try again.");
  if (
    universe.creator.type !== challenge.creator_type ||
    universe.creator.id !== Number(challenge.creator_id)
  ) {
    throw new Error("This game's owner has changed. Get a new code and try again.");
  }
  if (!(await checkExperienceDescriptionContainsCode(universe.id, universe.rootPlaceId, challenge.code))) {
    throw new Error(
      `${challenge.code} is not showing in the description of "${universe.name}" yet. Just saved? Roblox can take a minute or two to update, so wait about 30 seconds and tap Verify again.`,
    );
  }

  const { data: used } = await sb
    .from("exchange_challenges")
    .update({ used_at: new Date().toISOString() })
    .eq("secret_hash", challenge.secret_hash)
    .is("used_at", null)
    .select("secret_hash");
  if (!used || used.length !== 1) throw new Error(missing);
  return { challenge, universe };
}

/**
 * Unverified usernames get a new profile that only this browser can open.
 * Verified (or seeded) accounts are never opened here: they get a code instead.
 */
export async function signInWithUsername(
  rawUsername: string,
  options: { referralCode?: string; universeId?: number; password?: string; useCode?: boolean } = {},
) {
  const { universeId } = options;
  const user = await lookupEligibleUser(rawUsername);
  const sb = getExchangeDb();
  const protectedProfile = await findProtectedProfile(user.id);

  if (protectedProfile && hasPassword(protectedProfile) && !options.useCode && !universeId) {
    if (!options.password) {
      return {
        kind: "password" as const,
        robloxUsername: user.name,
        avatarUrl: user.avatarUrl,
      };
    }
    await checkPassword(protectedProfile, options.password);
    return {
      kind: "session" as const,
      sessionToken: await createSession(protectedProfile.id),
      profile: mapProfile(protectedProfile, await getDailyPlaytestCount(protectedProfile.id)),
    };
  }

  if (protectedProfile) {
    const [games, listedRes] = await Promise.all([
      fetchRobloxUserPublicGames(user.id),
      sb.from("exchange_games").select("universe_id").eq("owner_profile_id", protectedProfile.id),
    ]);
    if (games.length === 0) {
      throw new Error(
        `@${user.name} is protected, and we could not find a public game on that account to verify with. Try again shortly.`,
      );
    }
    const listed = new Set((listedRes.data ?? []).map((g) => Number(g.universe_id)));
    const chosen = universeId
      ? games.find((g) => g.id === universeId)
      : (games.find((g) => listed.has(g.id)) ?? games[0]);
    if (!chosen) throw new Error("Pick one of your own public games.");
    const universe = await fetchRobloxUniverse(chosen.id);
    if (!universe) throw new Error("Could not reach Roblox to check your game. Please try again.");
    if (universe.creator.type !== "User" || universe.creator.id !== user.id) {
      throw new Error("Only a game owned directly by your account can be used to sign in.");
    }
    const started = await createChallenge("signin", protectedProfile.id, user.id, universe, null);
    return {
      kind: "code" as const,
      challengeSecret: started.challengeSecret,
      code: started.code,
      robloxUsername: user.name,
      avatarUrl: user.avatarUrl,
      games: games.map((g) => ({ universeId: g.id, name: g.name })),
    };
  }

  let referredById: string | null = null;
  const refClean = (options.referralCode ?? "").trim().toUpperCase();
  if (refClean) {
    const { data: referrer } = await sb
      .from("exchange_profiles")
      .select("id, roblox_user_id")
      .eq("referral_code", refClean)
      .maybeSingle();
    if (referrer && Number(referrer.roblox_user_id) !== user.id) referredById = referrer.id as string;
  }

  const { data: inserted, error } = await sb
    .from("exchange_profiles")
    .insert({
      roblox_user_id: user.id,
      roblox_username: user.name,
      display_name: user.displayName,
      avatar_url: user.avatarUrl,
      account_created_at: user.created,
      bio_verified: false,
      owner_verified: false,
      referral_code: generateReferralCode(),
      referred_by_profile_id: referredById,
    })
    .select("*")
    .single();
  if (error || !inserted) throw new Error("Could not create your profile. Please try again.");

  const profile = inserted as ProfileRow;
  return {
    kind: "session" as const,
    sessionToken: await createSession(profile.id),
    profile: mapProfile(profile, 0),
  };
}

export async function completeSignIn(rawSecret: string | undefined) {
  const { challenge, universe } = await redeemChallenge("signin", rawSecret);
  if (universe.creator.type !== "User" || universe.creator.id !== Number(challenge.roblox_user_id)) {
    throw new Error("Only a game owned directly by your account can be used to sign in.");
  }

  const sb = getExchangeDb();
  const nowIso = new Date().toISOString();
  const { data, error } = await sb
    .from("exchange_profiles")
    .update({ bio_verified: true, owner_verified: true, claim_locked: false, updated_at: nowIso })
    .eq("id", challenge.profile_id)
    .eq("roblox_user_id", universe.creator.id)
    .select("*")
    .single();
  if (error || !data) throw new Error("Could not finish signing in. Please try again.");

  // The account is proven, so any listed game Roblox says it created is proven too.
  const { data: unproven } = await sb
    .from("exchange_games")
    .select("id, universe_id")
    .eq("owner_profile_id", challenge.profile_id)
    .eq("ownership_verified", false)
    .limit(10);
  await Promise.all(
    (unproven ?? []).map(async (game) => {
      const listed = await fetchRobloxUniverse(Number(game.universe_id));
      if (listed?.creator.type !== "User" || listed.creator.id !== universe.creator.id) return;
      await sb
        .from("exchange_games")
        .update({ ownership_verified: true, updated_at: nowIso })
        .eq("id", game.id);
    }),
  );

  const profile = data as ProfileRow;
  return {
    sessionToken: await createSession(profile.id, true),
    profile: mapProfile(profile, await getDailyPlaytestCount(profile.id)),
  };
}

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
      .eq("owner_verified", true),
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
    const { data: owner } = await sb
      .from("exchange_profiles")
      .select("roblox_user_id")
      .eq("id", game.owner_profile_id)
      .maybeSingle();
    if (owner && Number(owner.roblox_user_id) === Number(profileRow.roblox_user_id)) {
      throw new Error("You cannot playtest your own game.");
    }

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

/** Only succeeds if the balance has not changed since it was read, so points cannot be spent twice. */
async function changePoints(profileId: string, from: number, to: number): Promise<boolean> {
  const { data } = await getExchangeDb()
    .from("exchange_profiles")
    .update({ qa_points: to, updated_at: new Date().toISOString() })
    .eq("id", profileId)
    .eq("qa_points", from)
    .select("id");
  return data?.length === 1;
}

async function refundPoints(profileId: string, amount: number): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data } = await getExchangeDb()
      .from("exchange_profiles")
      .select("qa_points")
      .eq("id", profileId)
      .maybeSingle();
    if (!data) return;
    const current = Number(data.qa_points);
    if (await changePoints(profileId, current, current + amount)) return;
  }
}

function requirePoints(profileRow: ProfileRow, cost: number): void {
  if (Number(profileRow.qa_points) < cost) {
    throw new Error(
      `You need ${cost} QA Points (you currently have ${profileRow.qa_points}). Complete a playtest first!`,
    );
  }
}

export async function topUpExchangeGame(profileRow: ProfileRow, gameId: string, rawSlots?: number) {
  const sb = getExchangeDb();
  const slots = Math.max(1, Math.min(20, Math.floor(Number(rawSlots) || 1)));
  const cost = slots * POINTS_PER_TESTER_SLOT;
  const points = Number(profileRow.qa_points);
  requirePoints(profileRow, cost);

  const { data: gameData } = await sb
    .from("exchange_games")
    .select("*")
    .eq("id", gameId)
    .eq("owner_profile_id", profileRow.id)
    .maybeSingle();
  const game = gameData as GameRow | null;
  if (!game) throw new Error("Game not found in your account.");

  if (!(await changePoints(profileRow.id, points, points - cost))) {
    throw new Error("Your points balance just changed. Please try again.");
  }
  const { error } = await sb
    .from("exchange_games")
    .update({
      credits_remaining: Number(game.credits_remaining) + slots,
      active: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", game.id);
  if (error) {
    await refundPoints(profileRow.id, cost);
    throw new Error("Could not add that tester slot. Your points were not spent.");
  }
  return { creditsAdded: slots, remainingPoints: points - cost };
}

/** Step 1 of listing: check everything that can be checked, then issue a code. Spends nothing. */
export async function startGameListing(
  profileRow: ProfileRow,
  payload: {
    robloxInput?: string;
    genre?: string;
    pitch?: string;
    focusPrompt?: string;
    ownerCheckQuestion?: string;
  },
) {
  const sb = getExchangeDb();
  requirePoints(profileRow, POINTS_PER_TESTER_SLOT);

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

  const match = (await searchRobloxGames(robloxInput)).matched;
  if (!match) {
    throw new Error("Could not match that Roblox game. Paste the full roblox.com/games/... URL or Place ID.");
  }
  const universe = await fetchRobloxUniverse(match.universeId);
  if (!universe) throw new Error("Could not reach Roblox to check your game. Please try again.");
  await assertCanList(profileRow, universe);

  const { data: dup } = await sb
    .from("exchange_games")
    .select("id")
    .eq("place_id", universe.rootPlaceId)
    .eq("ownership_verified", true)
    .maybeSingle();
  if (dup) throw new Error("This Roblox game is already listed in the Exchange.");

  return createChallenge("publish", profileRow.id, Number(profileRow.roblox_user_id), universe, {
    genre,
    pitch: pitch.slice(0, 180),
    focusPrompt: focusPrompt.slice(0, 240),
    ownerCheckQuestion: ownerCheckQuestion ? ownerCheckQuestion.slice(0, 160) : null,
    iconUrl: match.iconUrl,
  });
}

/**
 * A code only proves someone can edit the game. For user-owned games the game's
 * creator must also be the signed-in Roblox user. Group games never verify a person.
 */
async function assertCanList(profileRow: ProfileRow, universe: RobloxUniverse): Promise<void> {
  if (universe.creator.type !== "User") return;
  if (universe.creator.id !== Number(profileRow.roblox_user_id)) {
    throw new Error(
      `"${universe.name}" belongs to @${universe.creator.name}, but you are signed in as @${profileRow.roblox_username}. Sign in with the account that owns the game.`,
    );
  }
  const existing = await findProtectedProfile(universe.creator.id);
  if (existing && existing.id !== profileRow.id) {
    throw new Error(
      `@${universe.creator.name} already has a verified account here. Sign out, then sign in with that username and a game code.`,
    );
  }
}

/** Step 2 of listing: the code is live, so verify ownership, spend the points and publish. */
export async function completeGameListing(profileRow: ProfileRow, rawSecret: string | undefined) {
  const sb = getExchangeDb();
  const cost = POINTS_PER_TESTER_SLOT;
  const points = Number(profileRow.qa_points);
  requirePoints(profileRow, cost);

  const { challenge, universe } = await redeemChallenge("publish", rawSecret, profileRow.id);
  await assertCanList(profileRow, universe);
  const listing = challenge.listing;
  if (!listing) throw new Error("Your listing details were lost. Please start again.");

  if (!(await changePoints(profileRow.id, points, points - cost))) {
    throw new Error("Your points balance just changed. Get a new code and try again.");
  }

  try {
    const nowIso = new Date().toISOString();
    if (universe.creator.type === "User" && !profileRow.owner_verified) {
      const { error } = await sb
        .from("exchange_profiles")
        .update({ bio_verified: true, owner_verified: true, claim_locked: false, updated_at: nowIso })
        .eq("id", profileRow.id);
      if (error) throw new Error("Could not verify your account.");
    }

    const fields = {
      owner_profile_id: profileRow.id,
      universe_id: universe.id,
      title: universe.name,
      creator_name: universe.creator.name,
      icon_url: listing.iconUrl,
      genre: listing.genre,
      pitch: listing.pitch,
      focus_prompt: listing.focusPrompt,
      owner_check_question: listing.ownerCheckQuestion,
      ownership_verified: true,
      active: true,
    };

    // A listing made before codes existed was never proven, so the real owner takes it over.
    const { data: old } = await sb
      .from("exchange_games")
      .select("*")
      .eq("place_id", universe.rootPlaceId)
      .maybeSingle();
    const oldGame = old as GameRow | null;
    const { data: saved, error } = oldGame
      ? await sb
          .from("exchange_games")
          .update({
            ...fields,
            credits_remaining: Number(oldGame.credits_remaining) + 1,
            updated_at: nowIso,
          })
          .eq("id", oldGame.id)
          .eq("ownership_verified", false)
          .select("*")
          .single()
      : await sb
          .from("exchange_games")
          .insert({
            ...fields,
            place_id: universe.rootPlaceId,
            is_founder_seed: false,
            credits_remaining: 1,
            verified_playtests: 0,
            stream_ready: false,
          })
          .select("*")
          .single();
    if (error || !saved) throw new Error("Could not list your game.");
    return {
      game: mapGame(saved as GameRow),
      remainingPoints: points - cost,
      canCreatePassword: universe.creator.type === "User" && !hasPassword(profileRow),
    };
  } catch (err) {
    await refundPoints(profileRow.id, cost);
    const reason = err instanceof Error ? err.message : "Could not list your game.";
    throw new Error(`${reason} Your points were not spent. Get a new code and try again.`);
  }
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
