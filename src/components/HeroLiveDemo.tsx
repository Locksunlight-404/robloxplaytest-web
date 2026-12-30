"use client";

import Image from "next/image";
import { type CSSProperties, useEffect, useState } from "react";

type DemoMode = "auto" | "before" | "after";
type DemoPhase = "before" | "transition" | "after";

const LOOP_MS = 13400;
const BEFORE_END_MS = 3600;
const TRANSITION_END_MS = 4450;
const QUEUE_ADD_MS = 5800;
const GIFT_BUMP_MS = 7800;
const HERE_CONFIRM_MS = 10400;

type ChatLine = {
  id: string;
  user: string;
  color: string;
  text: string;
  atMs: number;
  kind?: "spam" | "cmd" | "gift" | "here";
  badge?: string;
};

const BEFORE_CHAT: ChatLine[] = [
  { id: "b1", user: "@dev_kai", color: "#fb7185", text: "PLAY MY GAME TOWER OF HELL!!", atMs: 0, kind: "spam" },
  { id: "b2", user: "@maya_builds", color: "#f59e0b", text: "pls play my game next bro!!", atMs: 350, kind: "spam" },
  { id: "b3", user: "@dev_kai", color: "#fb7185", text: "PLAY MY GAME TOWER OF HELL!!", atMs: 900, kind: "spam" },
  { id: "b4", user: "@zara_rb", color: "#38bdf8", text: "did u even write mine down??", atMs: 1450, kind: "spam" },
  { id: "b5", user: "@alex_plays", color: "#a78bfa", text: "u skipped my game :(", atMs: 2000, kind: "spam" },
  { id: "b6", user: "@dev_kai", color: "#fb7185", text: "PLAY MY GAME X PLS PLS!!", atMs: 2550, kind: "spam" },
  { id: "b7", user: "@noah_dev", color: "#34d399", text: "check mine next!! typing 5th time", atMs: 3050, kind: "spam" },
];

const AFTER_CHAT: ChatLine[] = [
  {
    id: "a0",
    user: "@maya_builds",
    color: "#38bdf8",
    text: "!play DOORS",
    atMs: 4450,
    kind: "cmd",
    badge: "Queued #1",
  },
  {
    id: "a1",
    user: "@chloe_gg",
    color: "#c084fc",
    text: "!play Adopt Me!",
    atMs: 4450,
    kind: "cmd",
    badge: "Queued #2",
  },
  {
    id: "a2",
    user: "@dev_kai",
    color: "#38bdf8",
    text: "!play Tower of Hell",
    atMs: QUEUE_ADD_MS,
    kind: "cmd",
    badge: "Queued #4",
  },
  {
    id: "a3",
    user: "@noah_dev",
    color: "#fbbf24",
    text: "sent Rose x30 (30 💎)",
    atMs: GIFT_BUMP_MS,
    kind: "gift",
    badge: "Bumped to #1 ↑",
  },
  {
    id: "a4",
    user: "@alex_plays",
    color: "#4ade80",
    text: "!here",
    atMs: HERE_CONFIRM_MS,
    kind: "here",
    badge: "Confirmed ✓",
  },
];

const NOTEPAD_LINES = [
  "throw a web",
  "blackout district",
  "voxel worlds trust",
  "resist in the ocean",
  "tower of hell pls??",
];

type QueueEntry = {
  id: string;
  title: string;
  user: string;
  icon: string;
  baseSlot: number;
  bumpedSlot: number;
  isGiftTarget?: boolean;
  isNewEntry?: boolean;
};

const QUEUE_ITEMS: QueueEntry[] = [
  {
    id: "doors",
    title: "DOORS",
    user: "@maya_builds",
    icon: "/media/hero/doors.png",
    baseSlot: 0,
    bumpedSlot: 1,
  },
  {
    id: "adoptme",
    title: "Adopt Me!",
    user: "@chloe_gg",
    icon: "/media/hero/adoptme.png",
    baseSlot: 1,
    bumpedSlot: 2,
  },
  {
    id: "bedwars",
    title: "BedWars",
    user: "@noah_dev",
    icon: "/media/hero/bedwars.png",
    baseSlot: 2,
    bumpedSlot: 0,
    isGiftTarget: true,
  },
  {
    id: "toh",
    title: "Tower of Hell",
    user: "@dev_kai",
    icon: "/media/hero/toh.png",
    baseSlot: 3,
    bumpedSlot: 3,
    isNewEntry: true,
  },
];

export function HeroLiveDemo() {
  const [mode, setMode] = useState<DemoMode>("auto");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(mq.matches);
    const rafId = window.requestAnimationFrame(syncMotion);
    mq.addEventListener?.("change", syncMotion);
    return () => {
      window.cancelAnimationFrame(rafId);
      mq.removeEventListener?.("change", syncMotion);
    };
  }, []);

  useEffect(() => {
    if (mode !== "auto" || reducedMotion) return;
    const timer = window.setInterval(() => {
      setElapsedMs((prev) => (prev + 100) % LOOP_MS);
    }, 100);
    return () => window.clearInterval(timer);
  }, [mode, reducedMotion]);

  const effectiveMs =
    mode === "before"
      ? 3300
      : mode === "after" || reducedMotion
        ? 11400
        : elapsedMs;

  const phase: DemoPhase =
    effectiveMs < BEFORE_END_MS
      ? "before"
      : effectiveMs < TRANSITION_END_MS
        ? "transition"
        : "after";

  const showNewQueueItem = phase === "after" && effectiveMs >= QUEUE_ADD_MS;
  const showGiftBump = phase === "after" && effectiveMs >= GIFT_BUMP_MS;
  const isGiftFresh = showGiftBump && effectiveMs < GIFT_BUMP_MS + 2200;
  const showHereConfirmed = phase === "after" && effectiveMs >= HERE_CONFIRM_MS;

  const visibleBeforeChat = BEFORE_CHAT.filter((m) => effectiveMs >= m.atMs);
  const visibleAfterChat = AFTER_CHAT.filter((m) => effectiveMs >= m.atMs);
  const queueCount = showNewQueueItem ? 4 : 3;

  const notepadVisibleCount =
    phase === "before"
      ? Math.min(NOTEPAD_LINES.length, 3 + Math.floor(effectiveMs / 1150))
      : NOTEPAD_LINES.length;

  const secondsTick = phase === "after" ? Math.floor((effectiveMs - TRANSITION_END_MS) / 1000) : 0;
  const playTimerText = `1:${String(24 + Math.max(0, secondsTick)).padStart(2, "0")}`;
  const progressPct = mode === "auto" && !reducedMotion ? (elapsedMs / LOOP_MS) * 100 : phase === "before" ? 28 : 100;

  function selectMode(next: DemoMode) {
    setMode(next);
    if (next === "auto") {
      setElapsedMs(0);
    }
  }

  return (
    <div
      className="hero-demo"
      data-phase={phase}
      data-bumped={showGiftBump ? "true" : "false"}
      data-testid="hero-live-demo"
    >
      {/* Top chrome bar */}
      <div className="hero-demo-bar">
        <div className="hero-demo-bar-left">
          <div className="window-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className={`hero-phase-pill phase-${phase}`}>
            <span className="hero-phase-dot" aria-hidden="true" />
            {phase === "before"
              ? "Before: Notepad & chat spam"
              : phase === "transition"
                ? "Replacing Notepad..."
                : "After: RobloxPlaytest pop-out"}
          </span>
        </div>

        <div className="hero-demo-controls" role="group" aria-label="Animation view">
          {(["auto", "before", "after"] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={`hero-demo-tab${mode === item ? " active" : ""}`}
              aria-pressed={mode === item}
              onClick={() => selectMode(item)}
              data-testid={`hero-demo-mode-${item}`}
            >
              {item === "auto" ? "Auto" : item === "before" ? "Before" : "After"}
            </button>
          ))}
        </div>
      </div>

      {/* Subtle loop progress bar */}
      <div className="hero-demo-progress" aria-hidden="true">
        <div
          className={`hero-demo-progress-fill phase-${phase}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main TikTok LIVE split stage (becomes portrait phone screen on mobile) */}
      <div className="hero-phone-shell">
        <div className="hero-phone-notch" aria-hidden="true">
          <span className="hero-phone-time">9:41</span>
          <span className="hero-phone-island" />
          <span className="hero-phone-signal">5G</span>
        </div>

        <div className="hero-demo-stage">
          {/* LEFT: Stacked TikTok LIVE Stream (Header -> Unobstructed Gameplay -> Queue Slot) */}
          <div className="hero-stream-col">
            {/* TikTok LIVE top header bar (above gameplay, never covering it) */}
            <div className="tt-live-hud">
              <div className="tt-host-pill">
                <span className="tt-avatar" aria-hidden="true">R</span>
                <span className="tt-host-meta">
                  <strong>@playtester_live</strong>
                  <span>14.2K likes</span>
                </span>
                <span className="tt-follow-pill">+ Follow</span>
              </div>
              <div className="tt-viewers-pill">
                <span className="tt-live-dot" aria-hidden="true" />
                <span>LIVE</span>
                <span className="tt-viewer-num">{phase === "after" ? "248" : "184"}</span>
              </div>
            </div>

            {/* TOP: 100% unobstructed Roblox gameplay video */}
            <div className="hero-video-box">
              <Image
                src="/media/hero/gameplay.jpg"
                alt="Roblox parkour gameplay running on a TikTok LIVE stream"
                fill
                sizes="(max-width: 860px) 100vw, 680px"
                priority
                className="hero-stream-bg"
              />
              <div className="hero-stream-vignette" aria-hidden="true" />
              <div className="tt-stream-tag" aria-hidden="true">
                <span className="tt-stream-tag-dot" />
                Playing Roblox · Testing viewer games
              </div>
            </div>

            {/* BOTTOM: Dedicated queue slot underneath the gameplay */}
            <div className="hero-queue-slot">
              {/* BEFORE: Messy white Windows Notepad awkwardly placed below the game */}
              <div
                className={`hero-notepad-wrap state-${phase}`}
                aria-hidden={phase === "after"}
              >
                <div className="win-notepad">
                  <div className="win-notepad-titlebar">
                    <span className="win-notepad-title">queue.txt - Notepad</span>
                    <span className="win-notepad-btns" aria-hidden="true">
                      <span>&#8211;</span>
                      <span>&#9633;</span>
                      <span className={`win-notepad-close${phase === "transition" ? " closing" : ""}`}>
                        &#10005;
                      </span>
                    </span>
                  </div>
                  <div className="win-notepad-menu" aria-hidden="true">
                    <span>File</span>
                    <span>Edit</span>
                    <span>Format</span>
                    <span>View</span>
                    <span>Help</span>
                  </div>
                  <div className="win-notepad-body">
                    <div className="win-notepad-heading">queue</div>
                    <div className="win-notepad-divider">---------------------</div>
                    {NOTEPAD_LINES.slice(0, notepadVisibleCount).map((line, i) => (
                      <div key={line} className="win-notepad-line">
                        {line}
                        {i === notepadVisibleCount - 1 ? <span className="win-caret" aria-hidden="true" /> : null}
                      </div>
                    ))}
                  </div>
                  <div className="win-notepad-sticker" aria-hidden="true">
                    STOP SPAMMING PLS!!
                  </div>
                </div>

                {phase === "transition" ? (
                  <div className="notepad-dismiss-badge" aria-hidden="true">
                    &#10005; Ditch Notepad
                  </div>
                ) : null}
              </div>

              {/* AFTER: Neat RobloxPlaytest Pop-Out Window aligned cleanly below the game */}
              <div
                className={`hero-popout-wrap state-${phase}`}
                aria-hidden={phase !== "after"}
              >
                <div className="rp-popout">
                  {/* Now Playing Hero */}
                  <div className={`rp-now-card${showHereConfirmed ? " confirmed-pulse" : ""}`}>
                    <Image
                      src="/media/hero/brookhaven.png"
                      alt="Brookhaven RP icon"
                      width={42}
                      height={42}
                      className="rp-now-icon"
                    />
                    <div className="rp-now-info">
                      <div className="rp-now-top">
                        <span className="rp-now-badge">NOW PLAYING ✓</span>
                        <span className="rp-timer-pill">⏱ {playTimerText}</span>
                      </div>
                      <div className="rp-now-title">Brookhaven RP</div>
                      <div className="rp-now-req">
                        <span>Requested by @alex_plays</span>
                        {showHereConfirmed ? (
                          <span className="rp-here-chip">!here ✓</span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Join instruction bar */}
                  <div className="rp-join-bar">
                    Type <span className="rp-cmd-chip">!play</span> followed by Game - Creator or URL
                  </div>

                  {/* Queue header */}
                  <div className="rp-queue-head">
                    <span>UP NEXT IN QUEUE</span>
                    <span className="rp-queue-count">{queueCount} in queue</span>
                  </div>

                  {/* Fixed-slot animated queue rows (BedWars glides smoothly from #3 -> #1 on gift!) */}
                  <ul className="rp-queue-list">
                    {QUEUE_ITEMS.map((entry) => {
                      const slot = showGiftBump ? entry.bumpedSlot : entry.baseSlot;
                      const pos = slot + 1;
                      const isHidden = Boolean(entry.isNewEntry && !showNewQueueItem);
                      const isBumped = Boolean(entry.isGiftTarget && showGiftBump);
                      const isNewHighlight = Boolean(entry.isNewEntry && showNewQueueItem);
                      const rowStyle = { "--slot": slot } as CSSProperties;

                      return (
                        <li
                          key={entry.id}
                          style={rowStyle}
                          data-game-id={entry.id}
                          data-slot={slot}
                          className={`rp-queue-row${isHidden ? " is-hidden" : ""}${isNewHighlight ? " is-new" : ""}${isBumped ? " is-bumped" : ""}${isBumped && isGiftFresh ? " is-bump-fresh" : ""}`}
                          aria-hidden={isHidden}
                        >
                          <span className={`rp-pos${isBumped ? " pos-gold" : ""}`}>#{pos}</span>
                          <Image
                            src={entry.icon}
                            alt={`${entry.title} icon`}
                            width={24}
                            height={24}
                            className="rp-row-icon"
                          />
                          <div className="rp-row-text">
                            <span className="rp-row-title">{entry.title}</span>
                            <span className="rp-row-user">{entry.user}</span>
                          </div>
                          {isBumped ? (
                            <span className="rp-gift-pill">
                              🎁 30 💎 {isGiftFresh ? "↑ #1" : "↑"}
                            </span>
                          ) : null}
                          {isNewHighlight ? (
                            <span className="rp-new-pill">NEW IN QUEUE</span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Live TikTok Chat Panel */}
          <aside className="hero-chat-panel" aria-label="Simulated TikTok LIVE chat">
            <div className="hero-chat-head">
              <span className="hero-chat-title">TikTok LIVE Chat</span>
              <span className={`hero-chat-status state-${phase}`}>
                {phase === "before"
                  ? "Chat flooded"
                  : phase === "transition"
                    ? "Switching..."
                    : "Auto-queued"}
              </span>
            </div>

            <div className={`hero-chat-feed state-${phase}`}>
              {phase === "before" ? (
                visibleBeforeChat.map((msg) => (
                  <div key={msg.id} className="chat-msg chat-msg-spam">
                    <span className="chat-user" style={{ color: msg.color }}>
                      {msg.user}
                    </span>
                    <span className="chat-text">{msg.text}</span>
                  </div>
                ))
              ) : phase === "transition" ? (
                <div className="chat-switch-notice">
                  <span className="chat-switch-spinner" aria-hidden="true" />
                  <strong>Connecting RobloxPlaytest...</strong>
                  <span>Chat commands replace manual typing</span>
                </div>
              ) : (
                visibleAfterChat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`chat-msg chat-msg-clean kind-${msg.kind ?? "cmd"}`}
                  >
                    <div className="chat-msg-line">
                      <span className="chat-user" style={{ color: msg.color }}>
                        {msg.user}
                      </span>
                      <span className="chat-text">{msg.text}</span>
                    </div>
                    {msg.badge ? (
                      <span className={`chat-badge kind-${msg.kind ?? "cmd"}`}>{msg.badge}</span>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            <div className={`hero-chat-footer state-${phase}`}>
              {phase === "before" ? (
                <span className="chat-warn-note">⚠ Streamer pausing gameplay to type into Notepad</span>
              ) : phase === "transition" ? (
                <span className="chat-switch-note">Loading transparent pop-out overlay...</span>
              ) : (
                <span className="chat-input-fake">Type !play &lt;game&gt; to join the queue...</span>
              )}
            </div>
          </aside>
        </div>

        <div className="hero-phone-homebar" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}
