export const PLAYTEST_DURATION_SEC = 480; // 8 minutes server-enforced for Roblox algorithm safety
export const POINTS_PER_PLAYTEST = 10;
export const STARTER_BONUS_POINTS = 2; // 1st playtest earns 10 + 2 = 12 pts (immediate listing!)
export const POINTS_PER_TESTER_SLOT = 12; // 16.7% Community Pool
export const REFERRAL_BONUS_POINTS = 12; // Paid after referred dev completes 2 verified playtests
export const STREAK_BONUS_DAYS = 5;
export const DAILY_PLAYTEST_CAP = 5;
export const STREAM_READY_THRESHOLD = 5;
export const MIN_ACCOUNT_AGE_DAYS = 30;
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_SCREENSHOT_BYTES = 220_000;

export const EXCHANGE_GENRES = [
  "All",
  "Simulator",
  "Obby",
  "Adventure",
  "Tycoon",
  "Action",
  "Roleplay",
  "Horror",
  "Racing",
  "Other",
] as const;

export type ExchangeGenre = (typeof EXCHANGE_GENRES)[number];

export const DIAGNOSTIC_TAGS = [
  "Clear Onboarding",
  "Fun Core Loop",
  "Got Stuck",
  "UI Confusing",
  "Lag / Performance",
  "Found a Bug",
] as const;

export type DiagnosticTag = (typeof DIAGNOSTIC_TAGS)[number];

export const MILESTONES = [
  { count: 5, label: "Stream-Ready", desc: "Qualifies for TikTok LIVE Spotlight" },
  { count: 10, label: "Bug-Checked", desc: "First 10 peer QA reviews" },
  { count: 25, label: "Retention-Ready", desc: "Solid opening loop verified" },
  { count: 50, label: "Community-Tested", desc: "Halfway to 100 testers" },
  { count: 100, label: "Launch-Tested", desc: "100 verified indie playtesters" },
] as const;

export interface ExchangeProfileDTO {
  id: string;
  robloxUserId: number;
  robloxUsername: string;
  displayName: string;
  avatarUrl: string | null;
  bioVerified: boolean;
  ownerVerified: boolean;
  hasPassword: boolean;
  qaPoints: number;
  completedPlaytests: number;
  helpfulCount: number;
  flaggedCount: number;
  streakDays: number;
  cooldownUntil: string | null;
  referralCode: string;
  dailyCompletedCount: number;
  dailyCap: number;
  trustedTester: boolean;
}

export interface ExchangeGameDTO {
  id: string;
  ownerProfileId: string | null;
  placeId: number;
  universeId: number;
  title: string;
  creatorName: string;
  iconUrl: string | null;
  genre: string;
  pitch: string;
  focusPrompt: string;
  ownerCheckQuestion: string | null;
  isFounderSeed: boolean;
  ownershipVerified: boolean;
  creditsRemaining: number;
  verifiedPlaytests: number;
  streamReady: boolean;
  active: boolean;
  robloxUrl: string;
  createdAt: string;
}

export interface ExchangeCodeDTO {
  code: string;
  universeId: number;
  gameName: string;
  expiresAt: string;
}

export interface ExchangePlaytestDTO {
  id: string;
  gameId: string;
  gameTitle: string;
  gameIconUrl: string | null;
  gamePlaceId: number;
  gameRobloxUrl: string;
  gameFocusPrompt: string;
  gameOwnerCheckQuestion: string | null;
  testerUsername?: string;
  testerAvatarUrl?: string | null;
  testerTrusted?: boolean;
  status: "active" | "submitted" | "approved" | "flagged" | "abandoned";
  startedAt: string;
  unlockAt: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  screenshotDataUrl?: string | null;
  tags: string[];
  hookNote: string | null;
  fixNote: string | null;
  ownerCheckAnswer: string | null;
  ownerRating: "helpful" | "low_effort" | null;
  ownerReply: string | null;
  pointsAwarded: number;
}

export interface ExchangeOverviewDTO {
  serverNow: string;
  profile: ExchangeProfileDTO | null;
  stats: {
    totalVerifiedPlaytests: number;
    totalActiveGames: number;
    streamReadyGames: number;
    verifiedCreators: number;
  };
  activeSession: ExchangePlaytestDTO | null;
  poolGames: ExchangeGameDTO[];
  streamReadySpotlight: ExchangeGameDTO[];
  myGames: ExchangeGameDTO[];
  incomingReports: ExchangePlaytestDTO[];
  myPastPlaytests: ExchangePlaytestDTO[];
}
