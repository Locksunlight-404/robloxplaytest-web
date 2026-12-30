export type PreviewShot = {
  id: string;
  src: string;
  label: string;
  title: string;
  caption: string;
  width: number;
  height: number;
};

export const DASHBOARD_PREVIEWS: PreviewShot[] = [
  {
    id: "dash-playing",
    src: "/media/v2/dashboard-playing.png",
    label: "Now Playing & Gifts",
    title: "Live queue, 1-click Roblox launch & Gift Bumps",
    caption:
      "Track the active game timer, launch Roblox Player in one click, and see gift-bumped games automatically sorted to the top.",
    width: 2640,
    height: 1640,
  },
  {
    id: "dash-waiting",
    src: "/media/v2/dashboard-waiting.png",
    label: "!here Check-In",
    title: "20-second !here check-in timer",
    caption:
      "Confirm the viewer is still watching before loading their game, with instant controls to confirm, retry, or move them to the back.",
    width: 2640,
    height: 1640,
  },
];

export const OVERLAY_PREVIEWS: PreviewShot[] = [
  {
    id: "ov-playing",
    src: "/media/v2/overlay-playing.png",
    label: "Now Playing",
    title: "Mobile-readable live queue overlay",
    caption:
      "Shows the active game, playtime timer, !play join strip, and upcoming games with gold badges for gift-bumped spots.",
    width: 960,
    height: 1380,
  },
  {
    id: "ov-waiting",
    src: "/media/v2/overlay-waiting.png",
    label: "!here Countdown",
    title: "Live !here check-in countdown",
    caption:
      "Synced directly with your dashboard so the viewer knows immediately it is their turn to type !here in chat.",
    width: 960,
    height: 1380,
  },
  {
    id: "ov-paused",
    src: "/media/v2/overlay-paused.png",
    label: "Queue Paused",
    title: "Pause new entries with a custom note",
    caption:
      "Keep the current game and remaining queue visible while letting chat know you are wrapping up.",
    width: 960,
    height: 1380,
  },
];

export type FeatureIconKey = "search" | "shield" | "timer" | "phone" | "pause" | "chat";

export const FEATURES: {
  icon: FeatureIconKey;
  title: string;
  body: string;
}[] = [
  {
    icon: "search",
    title: "Auto Roblox game lookup",
    body: "Matches game names, Game - Creator searches, or Roblox links with real icons. Unmatched indie games fill in live when the viewer pastes a link.",
  },
  {
    icon: "shield",
    title: "No duplicate spam",
    body: "The same game cannot be queued twice across chat commands, manual adds, or history re-queues.",
  },
  {
    icon: "timer",
    title: "!here check-in timer",
    body: "Gives the next viewer 20 seconds to confirm they are still watching, with optional auto-skip if they left.",
  },
  {
    icon: "phone",
    title: "Built for mobile viewers",
    body: "Transparent overlay scales cleanly in OBS Studio and TikTok LIVE Studio and auto-scrolls so everyone sees their spot.",
  },
  {
    icon: "pause",
    title: "Pause with a note",
    body: "Close new !play entries while finishing your final games without hiding the current queue.",
  },
  {
    icon: "chat",
    title: "Live chat & phone remote",
    body: "Scan a QR code to read TikTok chat and run the queue from your phone (from anywhere on Web, or local Wi-Fi on Windows).",
  },
];

export const FAQ = [
  {
    q: "Should I use the Web App or the Windows Desktop App?",
    a: "Use the Web App for zero setup on any browser (Windows, Mac, Chromebook, or phone). Choose the Windows Desktop App if you stream on Windows and want a 100% local TikTok connection plus a built-in frameless Pop-Out Window.",
  },
  {
    q: "Do I need to log into TikTok or Roblox?",
    a: "Never. Just enter your public TikTok @username and click Connect. RobloxPlaytest reads public live chat with zero passwords, zero account logins, and zero paywalls.",
  },
  {
    q: "How does TikTok gift queue bumping work?",
    a: "It is 100% optional and can be toggled on or off anytime in Settings. When enabled, gifts move a viewer's game higher up the queue by diamond value, and gifts sent before !play are credited automatically once they submit their game.",
  },
  {
    q: "Does it work with both OBS Studio and TikTok LIVE Studio?",
    a: "Yes. Both Web and Windows give you a transparent overlay URL to drop into a Browser Source (520x740 works great for portrait streams). The Windows app also includes a frameless Pop-Out Window if you prefer Window Capture.",
  },
  {
    q: "What if a viewer submits a tiny indie game that search misses?",
    a: "It still joins the queue so nobody is left out. One click prompts that viewer to paste their Roblox link or Place ID in chat, and the card updates with the real title and icon.",
  },
  {
    q: "Why does Windows show \"Windows protected your PC\" on the installer?",
    a: "Free open-source installers without a paid Microsoft signing certificate trigger SmartScreen. Click More info, then Run anyway, or inspect every line of code on GitHub first.",
  },
];
