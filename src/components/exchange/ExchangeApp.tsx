"use client";

import Image from "next/image";
import Link from "next/link";
import { type ChangeEvent, type ClipboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { Brand } from "@/components/Brand";
import { ShieldCheckIcon, TimerIcon } from "@/components/Icons";
import {
  DIAGNOSTIC_TAGS,
  EXCHANGE_GENRES,
  MILESTONES,
  PLAYTEST_DURATION_SEC,
  POINTS_PER_PLAYTEST,
  POINTS_PER_TESTER_SLOT,
  STARTER_BONUS_POINTS,
  STREAM_READY_THRESHOLD,
  type ExchangeOverviewDTO,
} from "@/lib/exchange/types";
import "@/app/exchange/exchange.css";

type WorkspaceTab = "pool" | "my-game" | "spotlight";

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, "0");
  return `${m}:${rem}`;
}

async function compressImageToWebP(file: Blob): Promise<string> {
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image."));
      el.src = imgUrl;
    });

    const maxW = 860;
    const scale = Math.min(1, maxW / Math.max(1, img.width));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let dataUrl = canvas.toDataURL("image/webp", 0.72);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    }
    if (dataUrl.length > 210_000) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.55);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export function ExchangeApp() {
  const [tab, setTab] = useState<WorkspaceTab>("pool");
  const [genre, setGenre] = useState<string>("All");
  const [overview, setOverview] = useState<ExchangeOverviewDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [nowMs, setNowMs] = useState<number>(0);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);

  // Auth modal (Quick Sign In + Optional Game Description Ownership Verify / Reset)
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<"signin" | "verify">("signin");
  const [authStep, setAuthStep] = useState<"username" | "code">("username");
  const [usernameInput, setUsernameInput] = useState<string>("");
  const [passcodeInput, setPasscodeInput] = useState<string>("");
  const [resetPasscodeInput, setResetPasscodeInput] = useState<string>("");
  const [modalError, setModalError] = useState<string>("");
  const [pendingVerify, setPendingVerify] = useState<{
    robloxUserId: number;
    robloxUsername: string;
    avatarUrl: string | null;
    bioCode: string;
    sampleGames: Array<{ id: number; name: string; rootPlaceId: number | null }>;
  } | null>(null);
  const [codeCopied, setCodeCopied] = useState<boolean>(false);

  // Active playtest submission form
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string>("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [hookNote, setHookNote] = useState<string>("");
  const [fixNote, setFixNote] = useState<string>("");
  const [ownerCheckAnswer, setOwnerCheckAnswer] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Add Game form
  const [gameUrlInput, setGameUrlInput] = useState<string>("");
  const [gameGenreInput, setGameGenreInput] = useState<string>("Simulator");
  const [gamePitchInput, setGamePitchInput] = useState<string>("");
  const [gameFocusInput, setGameFocusInput] = useState<string>("");
  const [gameCheckQInput, setGameCheckQInput] = useState<string>("");
  const [refCopied, setRefCopied] = useState<boolean>(false);
  const [streamCmdCopiedId, setStreamCmdCopiedId] = useState<string>("");

  const loadOverview = useCallback(async (selectedGenre: string) => {
    try {
      const qs = selectedGenre && selectedGenre !== "All" ? `?genre=${encodeURIComponent(selectedGenre)}` : "";
      const res = await fetch(`/api/exchange/overview${qs}`, { cache: "no-store" });
      const data = (await res.json()) as ExchangeOverviewDTO & { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not load Exchange.");
      setOverview(data);
      setServerOffsetMs(Date.parse(data.serverNow) - Date.now());
      setNowMs(Date.now());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load Exchange.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitial() {
      try {
        const qs = genre && genre !== "All" ? `?genre=${encodeURIComponent(genre)}` : "";
        const res = await fetch(`/api/exchange/overview${qs}`, { cache: "no-store" });
        const data = (await res.json()) as ExchangeOverviewDTO & { error?: string };
        if (!res.ok) throw new Error(data.error || "Could not load Exchange.");
        if (!cancelled) {
          setOverview(data);
          setServerOffsetMs(Date.parse(data.serverNow) - Date.now());
          setNowMs(Date.now());
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Could not load Exchange.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchInitial();
    return () => {
      cancelled = true;
    };
  }, [genre]);

  useEffect(() => {
    const tick = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(tick);
  }, []);

  function openAuthModal(mode: "signin" | "verify" = "signin") {
    setModalError("");
    setErrorMsg("");
    setAuthMode(mode);
    setAuthStep("username");
    setAuthModalOpen(true);
  }

  function closeAuthModal() {
    setModalError("");
    setAuthModalOpen(false);
  }

  async function handleQuickSignIn() {
    setModalError("");
    setErrorMsg("");
    setBusy(true);
    try {
      const refFromUrl =
        typeof window !== "undefined"
          ? (new URLSearchParams(window.location.search).get("ref") ?? "").trim().toUpperCase()
          : "";
      const res = await fetch("/api/exchange/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: usernameInput,
          passcode: passcodeInput,
          referralCode: refFromUrl,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not sign in.");
      }
      setPasscodeInput("");
      closeAuthModal();
      setSuccessMsg("Signed in! Pick a game below to start your first 8-minute QA playtest.");
      await loadOverview(genre);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleStartVerify() {
    setModalError("");
    setErrorMsg("");
    setBusy(true);
    try {
      const refFromUrl =
        typeof window !== "undefined"
          ? (new URLSearchParams(window.location.search).get("ref") ?? "").trim().toUpperCase()
          : "";
      const res = await fetch("/api/exchange/auth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: usernameInput, referralCode: refFromUrl }),
      });
      const data = (await res.json()) as {
        robloxUserId?: number;
        robloxUsername?: string;
        avatarUrl?: string | null;
        bioCode?: string;
        sampleGames?: Array<{ id: number; name: string; rootPlaceId: number | null }>;
        error?: string;
      };
      if (!res.ok || !data.robloxUserId || !data.bioCode) {
        throw new Error(data.error || "Could not find Roblox user.");
      }
      setPendingVerify({
        robloxUserId: data.robloxUserId,
        robloxUsername: data.robloxUsername || usernameInput,
        avatarUrl: data.avatarUrl ?? null,
        bioCode: data.bioCode,
        sampleGames: Array.isArray(data.sampleGames) ? data.sampleGames : [],
      });
      setResetPasscodeInput("");
      setAuthStep("code");
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Verification start failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteVerify() {
    if (!pendingVerify) return;
    setModalError("");
    setErrorMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          robloxUserId: pendingVerify.robloxUserId,
          newPasscode: resetPasscodeInput,
        }),
      });
      const data = (await res.json()) as { error?: string; matchedGameName?: string };
      if (!res.ok) throw new Error(data.error || "Game description verification failed.");
      closeAuthModal();
      setAuthStep("username");
      setPendingVerify(null);
      setResetPasscodeInput("");
      const via = data.matchedGameName ? ` via "${data.matchedGameName}"` : "";
      setSuccessMsg(`Roblox ownership verified${via}! You can remove the code from your game description now.`);
      await loadOverview(genre);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/exchange/auth/logout", { method: "POST" });
    setSuccessMsg("");
    await loadOverview(genre);
  }

  async function handleStartPlaytest(gameId: string) {
    if (!overview?.profile) {
      openAuthModal("signin");
      return;
    }
    setErrorMsg("");
    setSuccessMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gameId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not start playtest.");
      setScreenshotDataUrl("");
      setSelectedTags([]);
      setHookNote("");
      setFixNote("");
      setOwnerCheckAnswer("");
      await loadOverview(genre);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not start playtest.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAbandonSession(sessionId: string) {
    setBusy(true);
    setErrorMsg("");
    try {
      await fetch("/api/exchange/sessions/abandon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      await loadOverview(genre);
    } finally {
      setBusy(false);
    }
  }

  async function handlePasteScreenshot(e: ClipboardEvent<HTMLDivElement>) {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imgItem = items.find((it) => it.type.startsWith("image/"));
    if (!imgItem) return;
    e.preventDefault();
    const file = imgItem.getAsFile();
    if (!file) return;
    try {
      const compressed = await compressImageToWebP(file);
      setScreenshotDataUrl(compressed);
      setErrorMsg("");
    } catch {
      setErrorMsg("Could not read pasted image. Try taking a fresh screenshot.");
    }
  }

  async function handleFileScreenshot(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToWebP(file);
      setScreenshotDataUrl(compressed);
      setErrorMsg("");
    } catch {
      setErrorMsg("Could not read image file.");
    }
  }

  function toggleTag(tag: string) {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= 4) return prev;
      return [...prev, tag];
    });
  }

  async function handleSubmitReport() {
    const active = overview?.activeSession;
    if (!active) return;
    setErrorMsg("");
    setSuccessMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/sessions/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: active.id,
          screenshotDataUrl,
          tags: selectedTags,
          hookNote,
          fixNote,
          ownerCheckAnswer,
        }),
      });
      const data = (await res.json()) as {
        pointsEarned?: number;
        starterBonusAwarded?: boolean;
        streakBonusAwarded?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Could not submit report.");
      setScreenshotDataUrl("");
      setSelectedTags([]);
      setHookNote("");
      setFixNote("");
      setOwnerCheckAnswer("");
      const bonusNote = data.starterBonusAwarded
        ? " (+2 Starter Bonus unlocked! You now have 12 QA Points to list your own game!)"
        : data.streakBonusAwarded
          ? " (+12 Streak Bonus unlocked!)"
          : "";
      setSuccessMsg(`Playtest submitted! You earned +${data.pointsEarned ?? POINTS_PER_PLAYTEST} QA Points${bonusNote}`);
      if (data.starterBonusAwarded) setTab("my-game");
      await loadOverview(genre);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not submit report.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateGame() {
    setErrorMsg("");
    setSuccessMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          robloxInput: gameUrlInput,
          genre: gameGenreInput,
          pitch: gamePitchInput,
          focusPrompt: gameFocusInput,
          ownerCheckQuestion: gameCheckQInput,
          slots: 1,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not list your game.");
      setGameUrlInput("");
      setGamePitchInput("");
      setGameFocusInput("");
      setGameCheckQInput("");
      setSuccessMsg("Your game is now live in the Peer QA Playtest Pool!");
      await loadOverview(genre);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not list your game.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTopUpSlot(gameId: string) {
    setErrorMsg("");
    setSuccessMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "topup", gameId, slots: 1 }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not add tester slot.");
      setSuccessMsg("Added +1 verified tester slot to your game!");
      await loadOverview(genre);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not add tester slot.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewReport(playtestId: string, rating: "helpful" | "low_effort") {
    setErrorMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playtestId, rating }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Review failed.");
      setSuccessMsg(
        rating === "helpful"
          ? "Marked helpful! That tester earned Trusted QA reputation."
          : "Flagged as low-effort. Your tester slot has been refunded to your game.",
      );
      await loadOverview(genre);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Review failed.");
    } finally {
      setBusy(false);
    }
  }

  const profile = overview?.profile ?? null;
  const activeSession = overview?.activeSession ?? null;

  const remainingSec =
    activeSession && nowMs > 0
      ? Math.max(0, Math.ceil((Date.parse(activeSession.unlockAt) - (nowMs + serverOffsetMs)) / 1000))
      : PLAYTEST_DURATION_SEC;
  const timerUnlocked = Boolean(activeSession && nowMs > 0 && remainingSec === 0);
  const progressPct = activeSession
    ? Math.min(100, Math.max(0, ((PLAYTEST_DURATION_SEC - remainingSec) / PLAYTEST_DURATION_SEC) * 100))
    : 0;

  const referralUrl =
    profile && typeof window !== "undefined"
      ? `${window.location.origin}/exchange?ref=${profile.referralCode}`
      : "";

  const isFirstPlaytest = !profile || profile.completedPlaytests === 0;

  return (
    <div className="ex-shell">
      <header className="ex-topbar">
        <div className="container ex-topbar-inner">
          <div className="ex-topbar-left">
            <Link href="/" className="brand-link" aria-label="RobloxPlaytest home">
              <Brand subtitle="Peer QA Exchange" />
            </Link>
            <nav className="ex-subnav" aria-label="RobloxPlaytest apps">
              <Link href="/">Overview</Link>
              <Link href="/app">TikTok LIVE Queue</Link>
              <Link href="/exchange" className="active">
                Peer QA Exchange
              </Link>
            </nav>
          </div>

          <div className="ex-topbar-right">
            {profile ? (
              <>
                <div className="ex-user-chip">
                  {profile.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.avatarUrl} alt="" className="ex-user-avatar" />
                  ) : null}
                  <strong>@{profile.robloxUsername}</strong>
                  {profile.ownerVerified ? (
                    <span className="ex-owner-pill" title="Verified Roblox owner">
                      Verified Owner ✓
                    </span>
                  ) : null}
                  <span className="ex-pts-pill">{profile.qaPoints} pts</span>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                  Sign out
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openAuthModal("signin")}
                data-testid="exchange-verify-btn"
              >
                <span className="ex-cta-desktop">Sign In / Join</span>
                <span className="ex-cta-mobile">Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="container ex-main">
        {/* HERO BANNER */}
        <section className="ex-hero">
          <div>
            <div className="ex-kicker">Indie Roblox Peer QA Club</div>
            <h1>Playtest 1 indie game. Unlock real devs testing yours.</h1>
            <p className="ex-hero-sub">
              Trade structured 8-minute playtests and real bug/UX feedback with fellow Roblox creators.
              Earn <strong>5 verified playtests</strong> to unlock the <strong>Stream-Ready</strong> badge
              for RobloxPlaytest TikTok LIVE spotlights.
            </p>
            <div className="ex-algo-note">
              <ShieldCheckIcon size={16} />
              <span>8-min minimum sessions protect every creator&apos;s Roblox discovery metrics.</span>
            </div>
          </div>

          <div className="ex-stats-grid">
            <div className="ex-stat-box">
              <strong>{overview?.stats.totalVerifiedPlaytests ?? 0}</strong>
              <span>Verified QA Playtests</span>
            </div>
            <div className="ex-stat-box">
              <strong>{overview?.stats.totalActiveGames ?? 0}</strong>
              <span>Games Seeking Testers</span>
            </div>
            <div className="ex-stat-box">
              <strong>{overview?.stats.verifiedCreators ?? 0}</strong>
              <span>Verified Roblox Devs</span>
            </div>
            <div className="ex-stat-box">
              <strong>{overview?.stats.streamReadyGames ?? 0}</strong>
              <span>Stream-Ready Games</span>
            </div>
          </div>
        </section>

        {errorMsg ? (
          <div className="ex-alert ex-alert-error" role="alert">
            <span>{errorMsg}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setErrorMsg("")}>
              ✕
            </button>
          </div>
        ) : null}

        {successMsg ? (
          <div className="ex-alert ex-alert-success" role="status">
            <span>{successMsg}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSuccessMsg("")}>
              ✕
            </button>
          </div>
        ) : null}

        {/* ACTIVE 8-MIN PLAYTEST WORKSPACE */}
        {activeSession ? (
          <section className="ex-active-card" data-testid="active-playtest-workspace">
            <div className="ex-active-head">
              <div className="ex-active-game">
                {activeSession.gameIconUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeSession.gameIconUrl}
                    alt={activeSession.gameTitle}
                    className="ex-active-icon"
                  />
                ) : null}
                <div>
                  <div className="ex-kicker">Active QA Playtest Session</div>
                  <h2 style={{ margin: 0, fontSize: 21 }}>{activeSession.gameTitle}</h2>
                </div>
              </div>

              <div className={`ex-timer-box${timerUnlocked ? " ready" : ""}`}>
                <div className="ex-timer-value">
                  {timerUnlocked ? "READY ✓" : formatClock(remainingSec)}
                </div>
                <div className="ex-timer-label">
                  {timerUnlocked ? "8:00 minimum met · Submit below" : "Server-verified 8-min session"}
                </div>
              </div>
            </div>

            <div className="ex-progress-track">
              <div className="ex-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="ex-focus-banner">
              <strong>Creator&apos;s Focus Prompt:</strong> {activeSession.gameFocusPrompt}
            </div>

            <div className="ex-launch-row">
              <a
                href={`roblox://placeId=${activeSession.gamePlaceId}`}
                className="btn btn-primary btn-sm"
              >
                Launch in Roblox Player →
              </a>
              <a
                href={activeSession.gameRobloxUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                Open Roblox Game Page ↗
              </a>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => handleAbandonSession(activeSession.id)}
                disabled={busy}
              >
                Cancel Session
              </button>
            </div>

            {/* 45-Second Structured Feedback Form */}
            <div className="ex-form-grid">
              <div className="ex-field full">
                <label>1. Paste or upload 1 in-game screenshot (Ctrl+V anywhere inside this box)</label>
                <div
                  className="ex-paste-zone"
                  tabIndex={0}
                  onPaste={handlePasteScreenshot}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  aria-label="Paste or upload in-game screenshot"
                >
                  {screenshotDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={screenshotDataUrl} alt="Playtest screenshot proof" />
                  ) : (
                    <>
                      <strong>Press Ctrl+V to paste screenshot, or click to select an image</strong>
                      <span className="muted" style={{ fontSize: 12 }}>
                        Auto-compressed to WebP · Proves real in-game testing
                      </span>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={handleFileScreenshot}
                  />
                </div>
              </div>

              <div className="ex-field full">
                <label>2. Quick diagnostic tags (select 1–4)</label>
                <div className="ex-tag-grid">
                  {DIAGNOSTIC_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`ex-tag-btn${selectedTags.includes(tag) ? " selected" : ""}`}
                      onClick={() => toggleTag(tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ex-field">
                <label htmlFor="ex-hook-note">
                  3. What hooked you? ({hookNote.trim().length}/15+ chars)
                </label>
                <textarea
                  id="ex-hook-note"
                  className="ex-textarea"
                  placeholder="Be specific: e.g., The opening swing physics felt snappy and hatching the first egg was clear..."
                  value={hookNote}
                  onChange={(e) => setHookNote(e.target.value)}
                />
              </div>

              <div className="ex-field">
                <label htmlFor="ex-fix-note">
                  4. One bug or confusing moment ({fixNote.trim().length}/15+ chars)
                </label>
                <textarea
                  id="ex-fix-note"
                  className="ex-textarea"
                  placeholder="Be helpful: e.g., After zone 1 I wasn't sure where to upgrade my club until I spotted the arrow..."
                  value={fixNote}
                  onChange={(e) => setFixNote(e.target.value)}
                />
              </div>

              {activeSession.gameOwnerCheckQuestion ? (
                <div className="ex-field full">
                  <label htmlFor="ex-check-q">
                    5. Creator&apos;s quick check: {activeSession.gameOwnerCheckQuestion}
                  </label>
                  <input
                    id="ex-check-q"
                    type="text"
                    className="ex-input"
                    placeholder="Short answer from inside the game..."
                    value={ownerCheckAnswer}
                    onChange={(e) => setOwnerCheckAnswer(e.target.value)}
                  />
                </div>
              ) : null}
            </div>

            <div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={!timerUnlocked || busy}
                onClick={handleSubmitReport}
                data-testid="submit-playtest-btn"
              >
                {timerUnlocked
                  ? `Submit QA Report (+${isFirstPlaytest ? POINTS_PER_PLAYTEST + STARTER_BONUS_POINTS : POINTS_PER_PLAYTEST} QA Points)`
                  : `Report unlocks in ${formatClock(remainingSec)}`}
              </button>
            </div>
          </section>
        ) : null}

        {/* WORKSPACE NAVIGATION TABS */}
        <div className="ex-tabs-row">
          <div className="ex-tabs" role="tablist" aria-label="Exchange sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "pool"}
              className={`ex-tab${tab === "pool" ? " active" : ""}`}
              onClick={() => setTab("pool")}
              data-testid="ex-tab-pool"
            >
              Playtest Pool
              <span className="ex-tab-count">{overview?.poolGames.length ?? 0}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "my-game"}
              className={`ex-tab${tab === "my-game" ? " active" : ""}`}
              onClick={() => setTab("my-game")}
              data-testid="ex-tab-my-game"
            >
              My Game
              {overview && overview.incomingReports.length > 0 ? (
                <span className="ex-tab-count">{overview.incomingReports.length}</span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "spotlight"}
              className={`ex-tab${tab === "spotlight" ? " active" : ""}`}
              onClick={() => setTab("spotlight")}
              data-testid="ex-tab-spotlight"
            >
              Stream-Ready
              <span className="ex-tab-count">{overview?.streamReadySpotlight.length ?? 0}</span>
            </button>
          </div>

          {profile ? (
            <div className="muted" style={{ fontSize: 12.5, fontWeight: 600 }}>
              Today: {profile.dailyCompletedCount}/{profile.dailyCap} tests · Streak: {profile.streakDays}d
              {profile.trustedTester ? " · Trusted QA ✓" : ""}
            </div>
          ) : null}
        </div>

        {/* TAB 1: PLAYTEST POOL */}
        {tab === "pool" ? (
          <section>
            <div className="ex-genres" role="group" aria-label="Filter by genre">
              {EXCHANGE_GENRES.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`ex-genre-pill${genre === g ? " active" : ""}`}
                  onClick={() => setGenre(g)}
                >
                  {g}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="ex-empty">Loading peer playtest pool...</div>
            ) : !overview || overview.poolGames.length === 0 ? (
              <div className="ex-empty">
                <p style={{ margin: "0 0 8px", color: "var(--text)", fontWeight: 700 }}>
                  No more eligible games in this genre right now.
                </p>
                <p style={{ margin: 0, fontSize: 13.5 }}>
                  Try switching to <strong>All</strong> genres, or share your referral link on{" "}
                  <strong>My Game &amp; Road to 100</strong> to bring more indie devs into the pool.
                </p>
              </div>
            ) : (
              <div className="ex-game-grid">
                {overview.poolGames.map((game) => (
                  <article
                    key={game.id}
                    className={`ex-game-card${game.isFounderSeed ? " founder" : ""}`}
                  >
                    <div className="ex-game-top">
                      {game.iconUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={game.iconUrl} alt={game.title} className="ex-game-icon" />
                      ) : (
                        <div className="ex-game-icon" />
                      )}
                      <div className="ex-game-meta">
                        <div className="ex-badges">
                          {game.isFounderSeed ? (
                            <span className="ex-badge ex-badge-founder">Founder&apos;s Seed Game</span>
                          ) : null}
                          <span className="ex-badge ex-badge-genre">{game.genre}</span>
                          {game.streamReady ? (
                            <span className="ex-badge ex-badge-stream">Stream-Ready ✓</span>
                          ) : null}
                        </div>
                        <h3>{game.title}</h3>
                        <div className="ex-game-creator">
                          by @{game.creatorName} · {game.verifiedPlaytests}/100 verified tests
                        </div>
                      </div>
                    </div>

                    <p className="ex-game-pitch">{game.pitch}</p>

                    <div className="ex-game-focus">
                      <strong>What to test:</strong> {game.focusPrompt}
                    </div>

                    <div className="ex-game-foot">
                      <span className="ex-slot-info">
                        <TimerIcon size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                        8-min playtest · {game.creditsRemaining} open{" "}
                        {game.creditsRemaining === 1 ? "slot" : "slots"}
                      </span>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={Boolean(activeSession) || busy}
                        onClick={() => handleStartPlaytest(game.id)}
                        data-testid={`start-playtest-${game.placeId}`}
                      >
                        {isFirstPlaytest
                          ? `Playtest (+${POINTS_PER_PLAYTEST + STARTER_BONUS_POINTS} pts)`
                          : `Playtest (+${POINTS_PER_PLAYTEST} pts)`}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* TAB 2: MY GAME & ROAD TO 100 */}
        {tab === "my-game" ? (
          <section>
            {!profile ? (
              <div className="ex-empty">
                <h2 style={{ margin: "0 0 8px", color: "var(--text)" }}>Sign in with your Roblox username</h2>
                <p style={{ margin: "0 0 16px", fontSize: 14 }}>
                  Quick 5-second sign-in with your Roblox username and a creator passcode (not your Roblox password). Accounts must be 30+ days old.
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => openAuthModal("signin")}
                >
                  Sign In / Join
                </button>
              </div>
            ) : (
              <div className="ex-two-col">
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {/* MY LISTED GAMES */}
                  {overview?.myGames.map((mg) => {
                    const pct = Math.min(100, Math.round((mg.verifiedPlaytests / 100) * 100));
                    return (
                      <div key={mg.id} className="ex-panel">
                        <div className="ex-game-top">
                          {mg.iconUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={mg.iconUrl} alt={mg.title} className="ex-game-icon" />
                          ) : null}
                          <div className="ex-game-meta">
                            <div className="ex-badges">
                              <span className="ex-badge ex-badge-genre">{mg.genre}</span>
                              {mg.streamReady ? (
                                <span className="ex-badge ex-badge-stream">Stream-Ready ✓</span>
                              ) : null}
                            </div>
                            <h3>{mg.title}</h3>
                            <div className="ex-game-creator">
                              <strong>{mg.verifiedPlaytests} / 100</strong> Verified Playtests ·{" "}
                              <strong>{mg.creditsRemaining}</strong> active queue{" "}
                              {mg.creditsRemaining === 1 ? "slot" : "slots"}
                            </div>
                          </div>
                        </div>

                        <div className="ex-progress-track">
                          <div className="ex-progress-fill" style={{ width: `${pct}%` }} />
                        </div>

                        <div className="ex-milestones">
                          {MILESTONES.map((m) => (
                            <div
                              key={m.count}
                              className={`ex-mile${mg.verifiedPlaytests >= m.count ? " reached" : ""}`}
                            >
                              <strong>{m.count}</strong>
                              <span>{m.label}</span>
                            </div>
                          ))}
                        </div>

                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={profile.qaPoints < POINTS_PER_TESTER_SLOT || busy}
                            onClick={() => handleTopUpSlot(mg.id)}
                          >
                            Add +1 Tester Slot (-{POINTS_PER_TESTER_SLOT} pts)
                          </button>
                          <a
                            href={mg.robloxUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            Open on Roblox ↗
                          </a>
                        </div>
                      </div>
                    );
                  })}

                  {/* LIST NEW GAME FORM */}
                  <div className="ex-panel">
                    <h3>List a Roblox Game ({POINTS_PER_TESTER_SLOT} QA Points)</h3>
                    <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                      {profile.qaPoints >= POINTS_PER_TESTER_SLOT
                        ? `You have ${profile.qaPoints} QA Points — ready to list your game with 1 verified tester slot.`
                        : `Complete 1 verified 8-minute playtest in the Pool (${POINTS_PER_PLAYTEST + STARTER_BONUS_POINTS} pts with starter bonus) to unlock your listing immediately.`}
                    </p>

                    <div className="ex-field">
                      <label htmlFor="new-game-url">Roblox Game URL or Place ID</label>
                      <input
                        id="new-game-url"
                        type="text"
                        className="ex-input"
                        placeholder="https://www.roblox.com/games/123456789/Your-Game"
                        value={gameUrlInput}
                        onChange={(e) => setGameUrlInput(e.target.value)}
                      />
                    </div>

                    <div className="ex-field">
                      <label htmlFor="new-game-genre">Genre</label>
                      <select
                        id="new-game-genre"
                        className="ex-select"
                        value={gameGenreInput}
                        onChange={(e) => setGameGenreInput(e.target.value)}
                      >
                        {EXCHANGE_GENRES.filter((g) => g !== "All").map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ex-field">
                      <label htmlFor="new-game-pitch">1-line Pitch</label>
                      <input
                        id="new-game-pitch"
                        type="text"
                        className="ex-input"
                        placeholder="Short hook explaining what makes your game fun..."
                        value={gamePitchInput}
                        onChange={(e) => setGamePitchInput(e.target.value)}
                      />
                    </div>

                    <div className="ex-field">
                      <label htmlFor="new-game-focus">What should testers focus on?</label>
                      <textarea
                        id="new-game-focus"
                        className="ex-textarea"
                        placeholder="e.g., Does the tutorial make sense? Is the first boss too hard?"
                        value={gameFocusInput}
                        onChange={(e) => setGameFocusInput(e.target.value)}
                      />
                    </div>

                    <div className="ex-field">
                      <label htmlFor="new-game-checkq">
                        Optional: Quick in-game check question (proves they played)
                      </label>
                      <input
                        id="new-game-checkq"
                        type="text"
                        className="ex-input"
                        placeholder="e.g., What color is the shopkeeper's hat?"
                        value={gameCheckQInput}
                        onChange={(e) => setGameCheckQInput(e.target.value)}
                      />
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary btn-lg"
                      disabled={profile.qaPoints < POINTS_PER_TESTER_SLOT || busy}
                      onClick={handleCreateGame}
                    >
                      List Game &amp; Fund 1st Tester (-{POINTS_PER_TESTER_SLOT} pts)
                    </button>
                  </div>

                  {/* REFERRAL CARD */}
                  <div className="ex-panel">
                    <h3>Invite Roblox Dev Friends (+{POINTS_PER_TESTER_SLOT} QA Points)</h3>
                    <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                      Share your invite link. When a referred creator completes 2 verified playtests, you earn
                      +{POINTS_PER_TESTER_SLOT} QA Points (1 full tester slot) from the Community Pool.
                    </p>
                    <div className="ex-ref-box">
                      <input type="text" readOnly value={referralUrl} className="ex-input" />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          void navigator.clipboard?.writeText(referralUrl);
                          setRefCopied(true);
                          window.setTimeout(() => setRefCopied(false), 2000);
                        }}
                      >
                        {refCopied ? "Copied ✓" : "Copy"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* INCOMING QA FEEDBACK INBOX */}
                <div className="ex-panel">
                  <h3>Incoming QA Feedback Inbox ({overview?.incomingReports.length ?? 0})</h3>
                  {!overview || overview.incomingReports.length === 0 ? (
                    <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                      Once fellow devs finish an 8-minute playtest on your game, their screenshots,
                      diagnostic tags, and bug/UX notes appear here.
                    </p>
                  ) : (
                    <div className="ex-report-list">
                      {overview.incomingReports.map((rep) => (
                        <article key={rep.id} className="ex-report-card">
                          <div className="ex-report-head">
                            <div>
                              <strong>@{rep.testerUsername || "creator"}</strong>
                              {rep.testerTrusted ? (
                                <span className="ex-badge ex-badge-stream" style={{ marginLeft: 8 }}>
                                  Trusted QA ✓
                                </span>
                              ) : null}
                              <div className="muted" style={{ fontSize: 12 }}>
                                on {rep.gameTitle}
                              </div>
                            </div>
                            <span className="ex-badge ex-badge-genre">{rep.status}</span>
                          </div>

                          {rep.screenshotDataUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={rep.screenshotDataUrl}
                              alt={`Screenshot from ${rep.testerUsername || "tester"}`}
                              className="ex-report-shot"
                            />
                          ) : null}

                          <div className="ex-badges">
                            {rep.tags.map((t) => (
                              <span key={t} className="ex-badge ex-badge-genre">
                                {t}
                              </span>
                            ))}
                          </div>

                          <div style={{ fontSize: 13.5 }}>
                            <strong>Hook:</strong> {rep.hookNote}
                          </div>
                          <div style={{ fontSize: 13.5 }}>
                            <strong>Fix / Bug:</strong> {rep.fixNote}
                          </div>
                          {rep.ownerCheckAnswer ? (
                            <div style={{ fontSize: 12.5, color: "#bae6fd" }}>
                              <strong>Check Answer:</strong> {rep.ownerCheckAnswer}
                            </div>
                          ) : null}

                          {rep.status === "submitted" ? (
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={busy}
                                onClick={() => handleReviewReport(rep.id, "helpful")}
                              >
                                Mark Helpful ✓
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={busy}
                                onClick={() => handleReviewReport(rep.id, "low_effort")}
                              >
                                Flag Low-Effort (Refund Slot)
                              </button>
                            </div>
                          ) : null}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        ) : null}

        {/* TAB 3: STREAM-READY TIKTOK LIVE SPOTLIGHT */}
        {tab === "spotlight" ? (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="ex-panel">
              <h3>How Stream-Ready Works (Peer QA → TikTok LIVE)</h3>
              <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                Any indie game that earns <strong>{STREAM_READY_THRESHOLD}+ Verified Peer Playtests</strong>{" "}
                automatically unlocks the <strong>Stream-Ready</strong> badge and appears here for{" "}
                <Link href="/app" style={{ color: "var(--cyan)", fontWeight: 700 }}>
                  RobloxPlaytest TikTok LIVE
                </Link>{" "}
                streamers looking for pre-tested, playable viewer games. One live showcase introduces your
                game to 20–50+ real players organically.
              </p>
            </div>

            {!overview || overview.streamReadySpotlight.length === 0 ? (
              <div className="ex-empty">
                <p style={{ margin: "0 0 6px", color: "var(--text)", fontWeight: 700 }}>
                  Be the first game to earn the Stream-Ready badge!
                </p>
                <p style={{ margin: 0, fontSize: 13.5 }}>
                  Earn {STREAM_READY_THRESHOLD} verified peer playtests on your game to unlock a spot here.
                </p>
              </div>
            ) : (
              <div className="ex-game-grid">
                {overview.streamReadySpotlight.map((game) => (
                  <article key={game.id} className="ex-game-card">
                    <div className="ex-game-top">
                      {game.iconUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={game.iconUrl} alt={game.title} className="ex-game-icon" />
                      ) : null}
                      <div className="ex-game-meta">
                        <div className="ex-badges">
                          <span className="ex-badge ex-badge-stream">Stream-Ready ✓</span>
                          <span className="ex-badge ex-badge-genre">{game.genre}</span>
                        </div>
                        <h3>{game.title}</h3>
                        <div className="ex-game-creator">
                          by @{game.creatorName} · {game.verifiedPlaytests} verified QA tests
                        </div>
                      </div>
                    </div>
                    <p className="ex-game-pitch">{game.pitch}</p>
                    <div className="ex-game-foot">
                      <a
                        href={game.robloxUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        Open on Roblox ↗
                      </a>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          void navigator.clipboard?.writeText(`!play ${game.robloxUrl}`);
                          setStreamCmdCopiedId(game.id);
                          window.setTimeout(() => setStreamCmdCopiedId(""), 2000);
                        }}
                      >
                        {streamCmdCopiedId === game.id ? "Copied !play ✓" : "Copy !play for Stream"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}
      </main>

      {/* SIGN IN / OPTIONAL GAME OWNERSHIP VERIFICATION MODAL */}
      {authModalOpen ? (
        <div
          className="ex-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Sign in to Peer QA Exchange"
        >
          <div className="ex-modal">
            <div className="ex-modal-head">
              <h2>Sign in to QA Exchange</h2>
              <button
                type="button"
                className="modal-close-inline"
                onClick={closeAuthModal}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="ex-modal-tabs" role="tablist" aria-label="Sign in method">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "signin"}
                className={`ex-modal-tab${authMode === "signin" ? " active" : ""}`}
                onClick={() => {
                  setAuthMode("signin");
                  setModalError("");
                }}
                data-testid="auth-tab-signin"
              >
                Quick Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "verify"}
                className={`ex-modal-tab${authMode === "verify" ? " active" : ""}`}
                onClick={() => {
                  setAuthMode("verify");
                  setAuthStep("username");
                  setModalError("");
                }}
                data-testid="auth-tab-verify"
              >
                Verify Ownership / Reset
              </button>
            </div>

            {modalError ? (
              <div
                className="ex-alert ex-alert-error ex-modal-error"
                role="alert"
                data-testid="auth-modal-error"
              >
                <span>{modalError}</span>
              </div>
            ) : null}

            {authMode === "signin" ? (
              <>
                <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                  Enter your Roblox username and choose a passcode (<strong>not</strong> your Roblox
                  password). Accounts must be 30+ days old.
                </p>
                <div className="ex-field">
                  <label htmlFor="ex-signin-user">Roblox Username</label>
                  <input
                    id="ex-signin-user"
                    type="text"
                    autoComplete="username"
                    className="ex-input"
                    placeholder="e.g. Builderman"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                  />
                </div>
                <div className="ex-field">
                  <label htmlFor="ex-signin-pass">
                    Creator Passcode (6+ chars, NOT your Roblox password)
                  </label>
                  <input
                    id="ex-signin-pass"
                    type="password"
                    autoComplete="current-password"
                    className="ex-input"
                    placeholder="Choose or enter your passcode"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && usernameInput.trim() && passcodeInput.trim()) {
                        void handleQuickSignIn();
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  disabled={!usernameInput.trim() || !passcodeInput.trim() || busy}
                  onClick={handleQuickSignIn}
                  data-testid="auth-signin-submit"
                >
                  {busy ? "Signing in..." : "Continue →"}
                </button>
              </>
            ) : authStep === "username" ? (
              <>
                <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                  Optional: Prove you own a Roblox account (or reset a forgotten passcode) by pasting a
                  1-time code into any public Roblox experience description.
                </p>
                <div className="ex-field">
                  <label htmlFor="ex-roblox-user">Roblox Username</label>
                  <input
                    id="ex-roblox-user"
                    type="text"
                    autoComplete="username"
                    className="ex-input"
                    placeholder="e.g. Builderman"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && usernameInput.trim()) void handleStartVerify();
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  disabled={!usernameInput.trim() || busy}
                  onClick={handleStartVerify}
                  data-testid="auth-verify-start"
                >
                  {busy ? "Finding public games..." : "Get 1-Time Code →"}
                </button>
              </>
            ) : pendingVerify ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {pendingVerify.avatarUrl ? (
                    <Image
                      src={pendingVerify.avatarUrl}
                      alt=""
                      width={38}
                      height={38}
                      unoptimized
                      style={{ borderRadius: "50%" }}
                    />
                  ) : null}
                  <div>
                    <strong>@{pendingVerify.robloxUsername}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      Paste this code at the bottom of one of your public game descriptions (you can
                      remove it right after)
                    </div>
                  </div>
                </div>

                <div className="ex-code-banner">
                  <strong>{pendingVerify.bioCode}</strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      void navigator.clipboard?.writeText(pendingVerify.bioCode);
                      setCodeCopied(true);
                      window.setTimeout(() => setCodeCopied(false), 2000);
                    }}
                  >
                    {codeCopied ? "Copied ✓" : "Copy Code"}
                  </button>
                </div>

                {pendingVerify.sampleGames.length > 0 ? (
                  <div className="ex-sample-games">
                    <div className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                      Detected public experiences:
                    </div>
                    <ul>
                      {pendingVerify.sampleGames.map((g) => (
                        <li key={g.id}>{g.name}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <a
                  href="https://create.roblox.com/dashboard/creations"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  Open Roblox Creator Dashboard ↗
                </a>

                <div className="ex-field">
                  <label htmlFor="ex-reset-pass">
                    Set / Reset Passcode (optional, 6+ chars)
                  </label>
                  <input
                    id="ex-reset-pass"
                    type="password"
                    autoComplete="new-password"
                    className="ex-input"
                    placeholder="Leave blank to keep current passcode"
                    value={resetPasscodeInput}
                    onChange={(e) => setResetPasscodeInput(e.target.value)}
                  />
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setAuthStep("username");
                      setModalError("");
                    }}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    style={{ flex: 1 }}
                    disabled={busy}
                    onClick={handleCompleteVerify}
                    data-testid="auth-verify-complete"
                  >
                    {busy ? "Checking descriptions..." : "Verify Game Description ✓"}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
