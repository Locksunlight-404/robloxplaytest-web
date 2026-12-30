export const PLAYTEST_DURATION_SEC = 480; // 8 minutes, checked on the server
export const DAILY_PLAYTEST_CAP = 5;
export const MIN_ACCOUNT_AGE_DAYS = 30;
export const MIN_PASSWORD_LENGTH = 10;
export const MIN_FEEDBACK_LENGTH = 15;
export const MAX_SCREENSHOT_BYTES = 220_000;

export interface ExchangeProfileDTO {
  id: string;
  robloxUsername: string;
  avatarUrl: string | null;
  ownerVerified: boolean;
  hasPassword: boolean;
  /** Turns earned before adding a game. */
  bankedTurns: number;
  completedPlaytests: number;
}

export interface ExchangeGameDTO {
  id: string;
  placeId: number;
  title: string;
  creatorName: string;
  iconUrl: string | null;
  focusPrompt: string;
  ownershipVerified: boolean;
  robloxUrl: string;
  /** The site owner's own game, which never leaves the queue. */
  alwaysOn: boolean;
}

export interface ExchangeMyGameDTO extends ExchangeGameDTO {
  turnsLeft: number;
  testsReceived: number;
  /** Place in the queue, or null while it is out of turns or being tested. */
  position: number | null;
}

export interface ExchangeCodeDTO {
  code: string;
  universeId: number;
  gameName: string;
  expiresAt: string;
}

export interface ExchangePlaytestDTO {
  id: string;
  game: ExchangeGameDTO;
  testerUsername: string | null;
  status: "active" | "submitted" | "approved" | "flagged" | "abandoned";
  /** When feedback can be sent, or null until the tester opens the game. */
  unlockAt: string | null;
  screenshotDataUrl: string | null;
  hookNote: string | null;
  fixNote: string | null;
}

export interface ExchangeOverviewDTO {
  serverNow: string;
  profile: ExchangeProfileDTO | null;
  gamesWaiting: number;
  testsDone: number;
  nextGame: ExchangeGameDTO | null;
  /** True when the only games left for this person are ones they skipped. */
  onlySkippedLeft: boolean;
  activeTest: ExchangePlaytestDTO | null;
  myGames: ExchangeMyGameDTO[];
  feedback: ExchangePlaytestDTO[];
}
