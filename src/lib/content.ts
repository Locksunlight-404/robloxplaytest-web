export type Shot = {
  src: string;
  title: string;
  label: string;
  description: string;
};

export const DASHBOARD_SHOTS: Shot[] = [
  {
    src: "/media/01-dashboard-playing.png",
    label: "Now Playing",
    title: "Now Playing & Live Playtime Timer",
    description:
      "Active game card with the official icon, creator, player count, a live playtime badge, one-click Launch in Roblox, and the auto-following Live Chat Feed.",
  },
  {
    src: "/media/02-dashboard-waiting-here.png",
    label: "Waiting for !here",
    title: "Waiting for !here Check-In",
    description:
      "A live countdown for the viewer who submitted the game, with quick actions to confirm manually, restart the timer, move the game to the back, or change the Roblox match.",
  },
  {
    src: "/media/03-dashboard-paused-history.png",
    label: "Paused & History",
    title: "Queue Paused & History Tracking",
    description:
      "Pause new submissions with a custom note while you finish your last games. Every completed game is logged in History with one-click re-queue.",
  },
  {
    src: "/media/04-dashboard-settings.png",
    label: "Settings",
    title: "Queue Settings",
    description:
      "Customize chat commands, optional TikTok gift queue bumping, check-in timer length, duplicate viewer policy, overlay auto-scroll interval, sound cues, and an optional EulerStream API key.",
  },
];

export const OVERLAY_SHOTS: Shot[] = [
  {
    src: "/media/05-overlay-now-playing.png",
    label: "Now Playing",
    title: "Now Playing & Up Next",
    description:
      "Shows the active game, a live playtime badge, the !play instruction bar between Now Playing and the queue, and every upcoming game below.",
  },
  {
    src: "/media/06-overlay-waiting-here.png",
    label: "!here Countdown",
    title: "!here Check-In Countdown",
    description:
      "Highlights the viewer who needs to confirm with a bold countdown and progress bar that turns urgent red in the final 5 seconds.",
  },
  {
    src: "/media/07-overlay-new-toast.png",
    label: "New Game Toast",
    title: "New Game Added",
    description:
      "A compact notification the same height as a queue row, so new entries get celebrated without covering games already waiting.",
  },
  {
    src: "/media/08-overlay-ask-url.png",
    label: "Ask for URL",
    title: "Ask for Roblox URL",
    description:
      "When an indie game is not matched automatically, the overlay asks the viewer to paste their Roblox URL or Place ID in chat.",
  },
  {
    src: "/media/09-overlay-paused.png",
    label: "Queue Paused",
    title: "Queue Paused Banner",
    description:
      "Keeps the current game and remaining queue on screen while the join strip switches to an amber pause badge with your note.",
  },
];

export const HOW_IT_WORKS = [
  {
    title: "Chat types !play",
    body: "Viewers submit a game name, Game - Creator, or a Roblox URL. The app fetches the official icon, creator, and live player count automatically.",
  },
  {
    title: "Viewer confirms !here",
    body: "Click Next Game to start a check-in countdown (20 seconds by default). Only the viewer who submitted the game can confirm they are watching.",
  },
  {
    title: "Launch & play",
    body: "Hit Launch in Roblox to open Roblox Player directly, track playtime on screen, and move to the next game in one click.",
  },
];

export const GIFT_BUMP_HIGHLIGHTS = [
  {
    title: "100% optional streamer control",
    body: "Choose gift-bumped priority or strictly first-come, first-served in the guided first-launch Setup Wizard, and toggle it anytime in Settings.",
  },
  {
    title: "Automatic diamond-weight priority",
    body: "Heavier TikTok gifts automatically move a viewer's game higher up the line. Gifts sent before !play are saved and credited the moment they enter their game.",
  },
  {
    title: "Gift Bumps panel & gold badges",
    body: "Track who gifted, their gift weight, and the exact game they want tested in a dedicated Gift Bumps dashboard section, with gold badges on the queue, live chat feed, and mobile OBS overlay.",
  },
] as const;

export const FEATURES = [
  {
    icon: "🔎",
    tone: "cyan",
    title: "Smart Roblox lookup",
    body: "Resolves Roblox URLs, Game - Creator searches, and keywords with high-res icons. Unmatched indie games upgrade live when the viewer pastes their link.",
  },
  {
    icon: "🛡️",
    tone: "green",
    title: "Duplicate blocking",
    body: "The same game can never be queued twice, whether it comes from chat, a manual add, or a re-queue from history.",
  },
  {
    icon: "⏱️",
    tone: "amber",
    title: "!here countdown",
    body: "A customizable check-in timer with an urgent final 5 seconds, manual confirm, restart, move-to-back, and optional auto-advance.",
  },
  {
    icon: "📱",
    tone: "cyan",
    title: "Mobile-ready overlay",
    body: "Text scales to any OBS browser source and the queue smoothly auto-scrolls, so viewers on phones always see their spot.",
  },
  {
    icon: "⏸️",
    tone: "amber",
    title: "Pause with a note",
    body: "Stop new !play entries when you are wrapping up while the current game, queue, and !here checks keep working.",
  },
  {
    icon: "💬",
    tone: "green",
    title: "Live chat & phone remote",
    body: "Follow the auto-scrolling live chat on your PC, or scan a QR code to view TikTok chat and control the queue from your phone on local Wi-Fi.",
  },
] as const;

export const REQUIREMENTS = [
  "Windows 10 or 11 PC (64-bit)",
  "Roblox Player installed",
  "OBS Studio or TikTok LIVE Studio (for the overlay)",
  "No Node.js, TikTok, or Roblox account login required",
];

export const INSTALL_STEPS = [
  {
    title: "Download RobloxPlaytest-Setup.exe",
    body: "Grab the single Windows installer. Everything is built in, so there is no Node.js setup or terminal window.",
  },
  {
    title: "Windows SmartScreen: click More info, then Run anyway",
    body: "Because this is a free open-source app without a paid Microsoft signing certificate, Windows may show \"Windows protected your PC\". Click More info, then Run anyway to install.",
  },
  {
    title: "Open RobloxPlaytest & go live",
    body: "Launch from your Desktop or Start Menu, follow the quick Setup Wizard to enter your TikTok @username and choose standard or gift-bumped queue mode, and click Connect. Future updates install automatically on startup.",
  },
];

export const FAQ = [
  {
    q: "Why does Windows show \"Windows protected your PC\" when installing?",
    a: "New open-source apps that do not pay for an enterprise Microsoft code-signing certificate trigger Windows Defender SmartScreen until enough people install them. Click More info, then Run anyway. You can inspect 100% of the source code on GitHub before running the installer.",
  },
  {
    q: "Do I need to log into TikTok, Roblox, or any account?",
    a: "Never. Just enter your public TikTok @username and click Connect. The app reads public live chat directly with zero TikTok login, zero Roblox login, and zero third-party accounts, and saves your queue locally on your PC.",
  },
  {
    q: "How does TikTok gift queue bumping work, and is it optional?",
    a: "It is 100% optional. During the guided first-launch Setup Wizard (and anytime in Settings), you choose whether TikTok gifts bump the queue or keep it strictly first-come, first-served. When enabled, viewers who send gifts automatically move higher up the queue based on TikTok gift diamond weight, and gifts sent before !play are automatically credited once they enter their game. You also get a dedicated Gift Bumps dashboard section showing who gifted, their gift weight, and the exact game they want tested, plus gold gift badges on the queue, live chat feed, and mobile OBS overlay.",
  },
  {
    q: "What happens when someone submits an indie game that search misses?",
    a: "It still joins the queue so nobody is left out. The dashboard and overlay mark it as Needs URL and ask that viewer to paste their Roblox link or Place ID in chat. The moment they do, the card updates with the official title and icon.",
  },
  {
    q: "Can viewers spam the same game twice?",
    a: "No. Duplicate protection checks the active game and the whole queue across chat submissions, manual adds, and history re-queues.",
  },
  {
    q: "Does it work with OBS Studio and TikTok LIVE Studio?",
    a: "Yes. Add the overlay URL as a Browser Source, or use Pop-Out Window in the dashboard for a clean frameless window with no address bar.",
  },
  {
    q: "How does one-click Roblox launch work?",
    a: "Launch in Roblox opens the game straight in Roblox Player using its deep link, without extra browser tabs. A Web button is there when you want the game page.",
  },
];
