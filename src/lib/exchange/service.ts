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
  MAX_SCREENSHOT_BYTES,
  MIN_ACCOUNT_AGE_DAYS,
  MIN_FEEDBACK_LENGTH,
  MIN_PASSWORD_LENGTH,
  PLAYTEST_DURATION_SEC,
  type ExchangeCodeDTO,
  type ExchangeGameDTO,
  type ExchangeMyGameDTO,
  type ExchangeOverviewDTO,
  type ExchangePlaytestDTO,
  type ExchangeProfileDTO,
} from "./types";

export const EXCHANGE_COOKIE_NAME = "rpx_session";
export const CHALLENGE_COOKIE_NAME = "rpx_challenge";
export const SESSION_TTL_SEC = 90 * 24 * 60 * 60;
export const CHALLENGE_TTL_SEC = 20 * 60;
/** An unfinished test holds its game's turn for this long, then someone else can take it. */
const TEST_HOLD_MIN = 120;
/** unlock_at holds this until the tester opens the game, which starts the clock. */
const NOT_OPENED = "9999-01-01T00:00:00.000Z";
/** Dino Drive, by the owner of this site. It never runs out of turns and takes every other test. */
const HOUSE_PLACE_ID = 117343815060708;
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
  banked_turns: number;
  completed_playtests: number;
  helpful_count: number;
  flagged_count: number;
  cooldown_until: string | null;
}

interface GameRow {
  id: string;
  owner_profile_id: string | null;
  place_id: number;
  title: string;
  creator_name: string;
  icon_url: string | null;
  focus_prompt: string;
  ownership_verified: boolean;
  credits_remaining: number;
  verified_playtests: number;
  active: boolean;
  queued_at: string;
}

interface ListingDraft {
  focusPrompt: string;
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
  hook_note: string | null;
  fix_note: string | null;
  owner_rating: "helpful" | "low_effort" | null;
  owner_reply: string | null;
  created_at: string;
}

function mapGame(row: GameRow): ExchangeGameDTO {
  return {
    id: row.id,
    placeId: Number(row.place_id),
    title: row.title,
    creatorName: row.creator_name,
    iconUrl: row.icon_url,
    focusPrompt: row.focus_prompt,
    ownershipVerified: Boolean(row.ownership_verified),
    robloxUrl: `https://www.roblox.com/games/${row.place_id}`,
    alwaysOn: isHouseGame(row),
  };
}

function isHouseGame(row: GameRow): boolean {
  return Number(row.place_id) === HOUSE_PLACE_ID;
}

function mapProfile(row: ProfileRow): ExchangeProfileDTO {
  return {
    id: row.id,
    robloxUsername: row.roblox_username,
    avatarUrl: row.avatar_url,
    ownerVerified: Boolean(row.owner_verified),
    hasPassword: hasPassword(row),
    bankedTurns: Number(row.banked_turns),
    completedPlaytests: Number(row.completed_playtests),
  };
}

function isOpened(row: PlaytestRow): boolean {
  return Date.parse(row.unlock_at) < Date.parse(NOT_OPENED);
}

function mapPlaytest(row: PlaytestRow, game: GameRow, tester?: ProfileRow): ExchangePlaytestDTO {
  return {
    id: row.id,
    game: mapGame(game),
    testerUsername: tester?.roblox_username ?? null,
    status: row.status,
    unlockAt: isOpened(row) ? row.unlock_at : null,
    // Only the game's owner ever sees the screenshot.
    screenshotDataUrl: tester ? row.screenshot_data_url : null,
    hookNote: row.hook_note,
    fixNote: row.fix_note,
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
  options: { universeId?: number; password?: string; useCode?: boolean } = {},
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
      profile: mapProfile(protectedProfile),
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
    })
    .select("*")
    .single();
  if (error || !inserted) throw new Error("Could not create your profile. Please try again.");

  const profile = inserted as ProfileRow;
  return {
    kind: "session" as const,
    sessionToken: await createSession(profile.id),
    profile: mapProfile(profile),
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
    profile: mapProfile(profile),
  };
}

type Db = ReturnType<typeof getExchangeDb>;

/**
 * Every game with a turn left, fewest tests first, then longest wait.
 * Turns held by a test in progress do not count. The house game is always included.
 */
async function getQueue(sb: Db): Promise<GameRow[]> {
  const heldSince = new Date(Date.now() - TEST_HOLD_MIN * 60 * 1000).toISOString();
  const [gamesRes, houseRes, heldRes] = await Promise.all([
    sb
      .from("exchange_games")
      .select("*")
      .eq("active", true)
      .gt("credits_remaining", 0)
      .order("verified_playtests", { ascending: true })
      .order("queued_at", { ascending: true })
      .limit(500),
    sb.from("exchange_games").select("*").eq("active", true).eq("place_id", HOUSE_PLACE_ID).limit(1),
    sb
      .from("exchange_playtests")
      .select("game_id")
      .eq("status", "active")
      .gt("started_at", heldSince),
  ]);
  if (gamesRes.error || houseRes.error || heldRes.error) {
    throw new Error("Could not load the queue. Please try again.");
  }
  const held = new Map<string, number>();
  for (const row of heldRes.data ?? []) held.set(row.game_id, (held.get(row.game_id) ?? 0) + 1);
  const members = ((gamesRes.data ?? []) as GameRow[]).filter(
    (g) => !isHouseGame(g) && Number(g.credits_remaining) > (held.get(g.id) ?? 0),
  );
  return [...members, ...((houseRes.data ?? []) as GameRow[])];
}

/** The house game takes every other test: first if the last test was someone else's game, otherwise second. */
async function placeHouseGame(sb: Db, games: GameRow[]): Promise<GameRow[]> {
  const house = games.find(isHouseGame);
  if (!house || games.length === 1) return games;
  const { data } = await sb
    .from("exchange_playtests")
    .select("game_id")
    .in("status", ["active", "submitted", "approved", "flagged"])
    .order("started_at", { ascending: false })
    .limit(1);
  const houseWasLast = data?.[0]?.game_id === house.id;
  const [first, ...rest] = games.filter((g) => g !== house);
  return houseWasLast ? [first, house, ...rest] : [house, first, ...rest];
}

/** Games this person cannot be given: their own, and any they have already tested. */
async function getExcludedGameIds(sb: Db, profileRow: ProfileRow): Promise<Set<string>> {
  const [testedRes, sameUserRes] = await Promise.all([
    sb
      .from("exchange_playtests")
      .select("game_id")
      .eq("tester_profile_id", profileRow.id)
      .in("status", ["active", "submitted", "approved", "flagged"]),
    // The same Roblox user can have an unverified profile in another browser.
    sb.from("exchange_profiles").select("id").eq("roblox_user_id", profileRow.roblox_user_id),
  ]);
  const ownIds = (sameUserRes.data ?? []).map((p) => p.id as string);
  const { data: ownGames } = await sb
    .from("exchange_games")
    .select("id")
    .in("owner_profile_id", ownIds.length > 0 ? ownIds : [profileRow.id]);
  return new Set([
    ...(testedRes.data ?? []).map((t) => t.game_id as string),
    ...(ownGames ?? []).map((g) => g.id as string),
  ]);
}

export async function getExchangeOverview(
  profileRow: ProfileRow | null,
  skippedIds: string[] = [],
): Promise<ExchangeOverviewDTO> {
  await autoApproveStaleReports();
  const sb = getExchangeDb();
  const [queue, testsRes] = await Promise.all([
    getQueue(sb),
    sb
      .from("exchange_playtests")
      .select("id", { count: "exact", head: true })
      .in("status", ["submitted", "approved"]),
  ]);

  const excluded = profileRow ? await getExcludedGameIds(sb, profileRow) : new Set<string>();
  const available = await placeHouseGame(
    sb,
    queue.filter((g) => !excluded.has(g.id)),
  );
  const skipped = new Set(skippedIds);
  const next = available.find((g) => !skipped.has(g.id)) ?? null;

  const overview: ExchangeOverviewDTO = {
    serverNow: new Date().toISOString(),
    profile: profileRow ? mapProfile(profileRow) : null,
    gamesWaiting: queue.length,
    testsDone: testsRes.count ?? 0,
    nextGame: next ? mapGame(next) : null,
    onlySkippedLeft: !next && available.length > 0,
    activeTest: null,
    myGames: [],
    feedback: [],
  };
  if (!profileRow) return overview;

  const [activeRes, myGamesRes] = await Promise.all([
    sb
      .from("exchange_playtests")
      .select("*")
      .eq("tester_profile_id", profileRow.id)
      .eq("status", "active")
      .maybeSingle(),
    sb
      .from("exchange_games")
      .select("*")
      .eq("owner_profile_id", profileRow.id)
      .eq("active", true)
      .order("created_at", { ascending: true }),
  ]);

  const active = activeRes.data as PlaytestRow | null;
  if (active) {
    const { data: game } = await sb
      .from("exchange_games")
      .select("*")
      .eq("id", active.game_id)
      .maybeSingle();
    if (game) overview.activeTest = mapPlaytest(active, game as GameRow);
  }

  const myGames = (myGamesRes.data ?? []) as GameRow[];
  overview.myGames = myGames.map((g): ExchangeMyGameDTO => {
    const position = queue.findIndex((q) => q.id === g.id);
    return {
      ...mapGame(g),
      turnsLeft: Number(g.credits_remaining),
      testsReceived: Number(g.verified_playtests),
      position: position >= 0 ? position + 1 : null,
    };
  });

  if (myGames.length > 0) {
    const { data: reports } = await sb
      .from("exchange_playtests")
      .select("*")
      .in(
        "game_id",
        myGames.map((g) => g.id),
      )
      .in("status", ["submitted", "approved"])
      .order("submitted_at", { ascending: false })
      .limit(40);
    const rows = (reports ?? []) as PlaytestRow[];
    const testerIds = Array.from(new Set(rows.map((r) => r.tester_profile_id)));
    const { data: testers } =
      testerIds.length > 0
        ? await sb.from("exchange_profiles").select("*").in("id", testerIds)
        : { data: [] };
    const testerMap = new Map(((testers ?? []) as ProfileRow[]).map((t) => [t.id, t]));
    const gameMap = new Map(myGames.map((g) => [g.id, g]));
    overview.feedback = rows.flatMap((r) => {
      const game = gameMap.get(r.game_id);
      const tester = testerMap.get(r.tester_profile_id);
      return game && tester ? [mapPlaytest(r, game, tester)] : [];
    });
  }
  return overview;
}

export async function startPlaytestSession(profileRow: ProfileRow, gameId: string) {
  const sb = getExchangeDb();

  if (profileRow.cooldown_until && Date.parse(profileRow.cooldown_until) > Date.now()) {
    throw new Error("Your last few tests were marked as not useful, so you need to take a short break. Try again in a day or two.");
  }
  if ((await getDailyPlaytestCount(profileRow.id)) >= DAILY_PLAYTEST_CAP) {
    throw new Error(`That's ${DAILY_PLAYTEST_CAP} tests in a day, thank you! Come back tomorrow for more.`);
  }

  const { data: running } = await sb
    .from("exchange_playtests")
    .select("id")
    .eq("tester_profile_id", profileRow.id)
    .eq("status", "active")
    .maybeSingle();
  if (running) throw new Error("You already have a test running. Finish or cancel it first.");

  const [queue, excluded] = await Promise.all([getQueue(sb), getExcludedGameIds(sb, profileRow)]);
  const game = queue.find((g) => g.id === gameId);
  if (excluded.has(gameId)) throw new Error("You cannot test your own game, or the same game twice.");
  if (!game) throw new Error("Someone just took that one. Here is the next game in the queue.");

  const { data: created, error } = await sb
    .from("exchange_playtests")
    .insert({
      game_id: game.id,
      tester_profile_id: profileRow.id,
      status: "active",
      started_at: new Date().toISOString(),
      unlock_at: NOT_OPENED,
    })
    .select("*")
    .single();
  if (error || !created) throw new Error("Could not start the test. Please try again.");
  return mapPlaytest(created as PlaytestRow, game);
}

/** The tester opened the game: start the clock. Opening it again does not restart it. */
export async function openPlaytestGame(profileRow: ProfileRow, sessionId: string) {
  const sb = getExchangeDb();
  await sb
    .from("exchange_playtests")
    .update({ unlock_at: new Date(Date.now() + PLAYTEST_DURATION_SEC * 1000).toISOString() })
    .eq("id", sessionId)
    .eq("tester_profile_id", profileRow.id)
    .eq("status", "active")
    .eq("unlock_at", NOT_OPENED);
  const { data } = await sb
    .from("exchange_playtests")
    .select("*")
    .eq("id", sessionId)
    .eq("tester_profile_id", profileRow.id)
    .eq("status", "active")
    .maybeSingle();
  const test = data as PlaytestRow | null;
  if (!test || !isOpened(test)) throw new Error("Could not start the timer. Please open the game again.");
  return { unlockAt: test.unlock_at, serverNow: new Date().toISOString() };
}

export async function abandonPlaytestSession(profileRow: ProfileRow, sessionId: string) {
  const { error } = await getExchangeDb()
    .from("exchange_playtests")
    .update({ status: "abandoned" })
    .eq("id", sessionId)
    .eq("tester_profile_id", profileRow.id)
    .eq("status", "active");
  if (error) throw new Error("Could not cancel the test. Please try again.");
}

/**
 * Adds or removes one turn without losing changes made at the same moment.
 * A game with no turns joins the back of the queue when it gains one.
 */
async function changeTurns(
  sb: Db,
  gameId: string,
  delta: 1 | -1,
  options: { tested?: 1 | -1; toBack?: boolean } = {},
): Promise<void> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data } = await sb.from("exchange_games").select("*").eq("id", gameId).maybeSingle();
    const game = data as GameRow | null;
    if (!game) return;
    const turns = Number(game.credits_remaining);
    const tested = Number(game.verified_playtests);
    const nowIso = new Date().toISOString();
    const { data: saved } = await sb
      .from("exchange_games")
      .update({
        credits_remaining: Math.max(0, turns + delta),
        verified_playtests: Math.max(0, tested + (options.tested ?? 0)),
        updated_at: nowIso,
        ...(options.toBack || (delta > 0 && turns === 0) ? { queued_at: nowIso } : {}),
      })
      .eq("id", gameId)
      .eq("credits_remaining", turns)
      .eq("verified_playtests", tested)
      .select("id");
    if (saved?.length === 1) return;
  }
  throw new Error("The queue is busy. Please try again.");
}

async function changeBankedTurns(sb: Db, profileId: string, delta: number): Promise<boolean> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data } = await sb
      .from("exchange_profiles")
      .select("banked_turns")
      .eq("id", profileId)
      .maybeSingle();
    if (!data) return false;
    const current = Number(data.banked_turns);
    if (current + delta < 0) return false;
    const { data: saved } = await sb
      .from("exchange_profiles")
      .update({ banked_turns: current + delta })
      .eq("id", profileId)
      .eq("banked_turns", current)
      .select("id");
    if (saved?.length === 1) return true;
  }
  return false;
}

/** The turn goes to the tester's game with the fewest turns, or is saved until they add one that needs it. */
async function giveTurn(sb: Db, profileId: string): Promise<string | null> {
  const { data } = await sb
    .from("exchange_games")
    .select("*")
    .eq("owner_profile_id", profileId)
    .eq("active", true)
    .neq("place_id", HOUSE_PLACE_ID)
    .order("credits_remaining", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(1);
  const game = ((data ?? []) as GameRow[])[0];
  if (!game) {
    await changeBankedTurns(sb, profileId, 1);
    return null;
  }
  await changeTurns(sb, game.id, 1);
  return game.title;
}

async function takeTurnBack(sb: Db, profileId: string): Promise<void> {
  if (await changeBankedTurns(sb, profileId, -1)) return;
  const { data } = await sb
    .from("exchange_games")
    .select("*")
    .eq("owner_profile_id", profileId)
    .gt("credits_remaining", 0)
    .order("credits_remaining", { ascending: false })
    .limit(1);
  const game = ((data ?? []) as GameRow[])[0];
  if (game) await changeTurns(sb, game.id, -1);
}

export async function submitPlaytestReport(
  profileRow: ProfileRow,
  payload: { sessionId: string; screenshotDataUrl: string; hookNote: string; fixNote: string },
) {
  const sb = getExchangeDb();
  const { data } = await sb
    .from("exchange_playtests")
    .select("*")
    .eq("id", payload.sessionId)
    .eq("tester_profile_id", profileRow.id)
    .eq("status", "active")
    .maybeSingle();
  const test = data as PlaytestRow | null;
  if (!test) throw new Error("That test is no longer running.");

  if (!isOpened(test)) throw new Error("Open the game in Roblox first. That starts the 8 minutes.");
  const remainingSec = Math.ceil((Date.parse(test.unlock_at) - Date.now()) / 1000);
  if (remainingSec > 0) {
    const clock = `${Math.floor(remainingSec / 60)}:${String(remainingSec % 60).padStart(2, "0")}`;
    throw new Error(`Keep playing! You can send feedback in ${clock}.`);
  }

  const screenshot = payload.screenshotDataUrl.trim();
  if (!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(screenshot)) {
    throw new Error("Add a screenshot from the game.");
  }
  if (screenshot.length > MAX_SCREENSHOT_BYTES) {
    throw new Error("That screenshot is too big. Please try another one.");
  }
  const hookNote = payload.hookNote.trim();
  const fixNote = payload.fixNote.trim();
  if (hookNote.length < MIN_FEEDBACK_LENGTH || fixNote.length < MIN_FEEDBACK_LENGTH) {
    throw new Error(`Write at least ${MIN_FEEDBACK_LENGTH} characters in each box.`);
  }

  // Only the first of two identical taps gets past this.
  const nowIso = new Date().toISOString();
  const { data: saved } = await sb
    .from("exchange_playtests")
    .update({
      status: "submitted",
      submitted_at: nowIso,
      screenshot_data_url: screenshot,
      hook_note: hookNote.slice(0, 500),
      fix_note: fixNote.slice(0, 500),
    })
    .eq("id", test.id)
    .eq("status", "active")
    .select("id");
  if (saved?.length !== 1) throw new Error("Could not send your feedback. Please try again.");

  await changeTurns(sb, test.game_id, -1, { tested: 1, toBack: true });
  const boostedGame = await giveTurn(sb, profileRow.id);
  await sb
    .from("exchange_profiles")
    .update({ completed_playtests: Number(profileRow.completed_playtests) + 1, updated_at: nowIso })
    .eq("id", profileRow.id);
  return { boostedGame };
}

/** Step 1 of adding a game: check everything that can be checked, then issue a code. */
export async function startGameListing(
  profileRow: ProfileRow,
  payload: { robloxInput?: string; focusPrompt?: string },
) {
  const sb = getExchangeDb();
  const robloxInput = String(payload.robloxInput ?? "").trim();
  const focusPrompt = String(payload.focusPrompt ?? "").trim();
  if (!robloxInput) throw new Error("Paste the link to your Roblox game.");
  if (focusPrompt.length < 10) throw new Error("Tell testers what to look at (at least 10 characters).");

  const match = (await searchRobloxGames(robloxInput)).matched;
  if (!match) throw new Error("Could not find that game. Paste the full roblox.com/games/... link.");
  const universe = await fetchRobloxUniverse(match.universeId);
  if (!universe) throw new Error("Could not reach Roblox to check your game. Please try again.");
  await assertCanList(profileRow, universe);

  const { data: dup } = await sb
    .from("exchange_games")
    .select("id")
    .eq("place_id", universe.rootPlaceId)
    .eq("ownership_verified", true)
    .maybeSingle();
  if (dup) throw new Error("That game has already been added.");

  return createChallenge("publish", profileRow.id, Number(profileRow.roblox_user_id), universe, {
    focusPrompt: focusPrompt.slice(0, 240),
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

/** Step 2: the code is live, so the game joins the queue. A person's first game gets one free turn. */
export async function completeGameListing(profileRow: ProfileRow, rawSecret: string | undefined) {
  const sb = getExchangeDb();
  const { challenge, universe } = await redeemChallenge("publish", rawSecret, profileRow.id);
  await assertCanList(profileRow, universe);
  const listing = challenge.listing;
  if (!listing) throw new Error("Your game details were lost. Please start again.");

  const nowIso = new Date().toISOString();
  if (universe.creator.type === "User" && !profileRow.owner_verified) {
    const { error } = await sb
      .from("exchange_profiles")
      .update({ bio_verified: true, owner_verified: true, claim_locked: false, updated_at: nowIso })
      .eq("id", profileRow.id);
    if (error) throw new Error("Could not verify your account. Please try again.");
  }

  const { count: ownedCount } = await sb
    .from("exchange_games")
    .select("id", { count: "exact", head: true })
    .eq("owner_profile_id", profileRow.id);
  const freeTurn = ownedCount === 0 ? 1 : 0;
  const banked = Number(profileRow.banked_turns);
  const bankedUsed = banked > 0 && (await changeBankedTurns(sb, profileRow.id, -banked)) ? banked : 0;

  const fields = {
    owner_profile_id: profileRow.id,
    universe_id: universe.id,
    title: universe.name,
    creator_name: universe.creator.name,
    icon_url: listing.iconUrl,
    focus_prompt: listing.focusPrompt,
    ownership_verified: true,
    active: true,
    queued_at: nowIso,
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
          credits_remaining: Number(oldGame.credits_remaining) + freeTurn + bankedUsed,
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
          pitch: "",
          credits_remaining: freeTurn + bankedUsed,
        })
        .select("*")
        .single();
  if (error || !saved) {
    if (bankedUsed > 0) await changeBankedTurns(sb, profileRow.id, bankedUsed);
    throw new Error("Could not add your game. Get a new code and try again.");
  }
  return {
    game: mapGame(saved as GameRow),
    turnsLeft: Number((saved as GameRow).credits_remaining),
    canCreatePassword: universe.creator.type === "User" && !hasPassword(profileRow),
  };
}

export async function reviewSubmittedPlaytest(
  ownerProfile: ProfileRow,
  payload: { playtestId: string; rating: "helpful" | "low_effort" },
) {
  const sb = getExchangeDb();
  const { data } = await sb
    .from("exchange_playtests")
    .select("*")
    .eq("id", payload.playtestId)
    .maybeSingle();
  const test = data as PlaytestRow | null;
  if (!test) throw new Error("That feedback could not be found.");
  const { data: game } = await sb
    .from("exchange_games")
    .select("id")
    .eq("id", test.game_id)
    .eq("owner_profile_id", ownerProfile.id)
    .maybeSingle();
  if (!game) throw new Error("Only the game's owner can do that.");

  const helpful = payload.rating === "helpful";
  const nowIso = new Date().toISOString();
  const { data: saved } = await sb
    .from("exchange_playtests")
    .update({
      status: helpful ? "approved" : "flagged",
      owner_rating: payload.rating,
      reviewed_at: nowIso,
    })
    .eq("id", test.id)
    .eq("status", "submitted")
    .select("id");
  if (saved?.length !== 1) throw new Error("You have already answered that one.");

  const { data: testerData } = await sb
    .from("exchange_profiles")
    .select("*")
    .eq("id", test.tester_profile_id)
    .maybeSingle();
  const tester = testerData as ProfileRow | null;
  if (helpful) {
    if (tester) {
      await sb
        .from("exchange_profiles")
        .update({ helpful_count: Number(tester.helpful_count) + 1, updated_at: nowIso })
        .eq("id", tester.id);
    }
    return { status: "approved" as const };
  }

  // Not useful: the owner gets the turn back and the tester loses the one they earned.
  await changeTurns(sb, test.game_id, 1, { tested: -1 });
  if (tester) {
    await takeTurnBack(sb, tester.id);
    const flags = Number(tester.flagged_count) + 1;
    await sb
      .from("exchange_profiles")
      .update({
        flagged_count: flags,
        cooldown_until:
          flags >= 2 ? new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString() : tester.cooldown_until,
        updated_at: nowIso,
      })
      .eq("id", tester.id);
  }
  return { status: "flagged" as const };
}
