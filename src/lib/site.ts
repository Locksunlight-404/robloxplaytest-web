// Central site configuration. Change values here or via Vercel environment variables.

export const SITE_NAME = "RobloxPlaytest";
export const SITE_DESCRIPTION =
  "Two free tools for Roblox: a TikTok LIVE queue that lets your chat pick the games, and a community where creators test each other's games.";

export const STREAM_NAME = "TikTok Stream Queue";
export const STREAM_DESCRIPTION =
  "Turn TikTok LIVE chat into an automatic Roblox playtest queue with live game icons, optional TikTok gift queue bumping, !here check-in timers, one-click Roblox launch, and a mobile-ready OBS overlay.";

export const GITHUB_URL = "https://github.com/Locksunlight-404/robloxplaytest";

/**
 * Where the "Download for Windows" button points.
 * Defaults to the latest public GitHub Release installer; override via NEXT_PUBLIC_DOWNLOAD_URL in Vercel if needed.
 */
export const DOWNLOAD_URL = (
  process.env.NEXT_PUBLIC_DOWNLOAD_URL ??
  `${GITHUB_URL}/releases/latest/download/RobloxPlaytest-Setup.exe`
).trim();

/** Fallback version label shown next to the download button before /api/latest-version resolves. */
export const APP_VERSION = (process.env.NEXT_PUBLIC_APP_VERSION ?? "v1.0.4").trim();

/** Absolute site URL used for Open Graph links. Falls back to Vercel's production URL. */
export const SITE_URL = (() => {
  const explicit = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "").trim();
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
})();

export const OBS_OVERLAY_URL = "http://localhost:3847/overlay?bg=transparent";
