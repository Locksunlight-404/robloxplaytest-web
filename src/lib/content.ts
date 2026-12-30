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
    label: "Playing a game",
    title: "Everything on one screen",
    caption:
      "See what is playing and what is next, and open each game in Roblox with one click.",
    width: 2640,
    height: 1640,
  },
  {
    id: "dash-waiting",
    src: "/media/v2/dashboard-waiting.png",
    label: "Checking in",
    title: "Is the next viewer still here?",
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
      "Shows the active game, playtime timer, !play join strip, and upcoming games with orange badges for gift-bumped spots.",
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

export const FEATURES = [
  {
    title: "Finds the game for you",
    body: "Chat can type a name, a creator, or a link. The real title and icon appear on their own.",
  },
  {
    title: "Checks the viewer is still there",
    body: "The next person has 20 seconds to type !here. If they have gone, skip to the next game.",
  },
  {
    title: "Gifts can jump the queue, if you want",
    body: "Leave it off for first come, first served. Turn it on and bigger gifts move a game further up.",
  },
  {
    title: "No repeats",
    body: "The same game cannot be queued twice, however many times someone types it.",
  },
  {
    title: "Easy to read on a phone",
    body: "The on-screen queue works in OBS and TikTok LIVE Studio, and scrolls so everyone sees their spot.",
  },
  {
    title: "Run it from your phone",
    body: "Scan a QR code to read chat and move the queue along without leaving your game.",
  },
  {
    title: "Wind down without drama",
    body: "Pause new requests with a short note while you finish the games already waiting.",
  },
];

export const FAQ = [
  {
    q: "Browser or Windows: which should I use?",
    a: "Start with the browser version: there is nothing to install, and it works on a Mac, Chromebook or phone too. Pick the Windows app if you want everything to run on your own PC, or you want the pop-out queue window.",
  },
  {
    q: "Do I need to log into TikTok or Roblox?",
    a: "Never. Just enter your public TikTok @username and click Connect. It only reads your public live chat, and everything is free.",
  },
  {
    q: "How do gifts move a game up the queue?",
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
