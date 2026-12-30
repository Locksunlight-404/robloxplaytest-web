"use client";

import { type ClipboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { GameHeading } from "@/components/exchange/GameHeading";
import {
  MIN_FEEDBACK_LENGTH,
  PLAYTEST_DURATION_SEC,
  type ExchangePlaytestDTO,
} from "@/lib/exchange/types";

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

export function ActiveTest({
  test,
  serverOffsetMs,
  onSent,
  onCancelled,
}: {
  test: ExchangePlaytestDTO;
  serverOffsetMs: number;
  onSent: (boostedGame: string | null) => void;
  onCancelled: () => void;
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [screenshot, setScreenshot] = useState<string>("");
  const [hookNote, setHookNote] = useState<string>("");
  const [fixNote, setFixNote] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [unlockAt, setUnlockAt] = useState<string | null>(test.unlockAt);
  /** The game was opened but the server has not confirmed it yet. */
  const openPending = useRef<boolean>(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const tick = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(tick);
  }, []);

  const startTimer = useCallback(async () => {
    openPending.current = true;
    try {
      const res = await fetch("/api/exchange/sessions/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: test.id }),
        keepalive: true, // The browser is about to hand over to Roblox.
      });
      const data = (await res.json()) as { unlockAt?: string; error?: string };
      if (!res.ok || !data.unlockAt) throw new Error(data.error);
      openPending.current = false;
      setUnlockAt(data.unlockAt);
      setError("");
    } catch {
      setError("The timer did not start. Tap the yellow button again.");
    }
  }, [test.id]);

  // If the phone cut the request off while switching to Roblox, try again on return.
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === "visible" && openPending.current) void startTimer();
    };
    document.addEventListener("visibilitychange", onReturn);
    return () => document.removeEventListener("visibilitychange", onReturn);
  }, [startTimer]);

  const opened = unlockAt !== null;
  const remainingSec = opened
    ? Math.min(
        PLAYTEST_DURATION_SEC,
        Math.max(0, Math.ceil((Date.parse(unlockAt) - nowMs - serverOffsetMs) / 1000)),
      )
    : PLAYTEST_DURATION_SEC;
  const donePct = Math.min(100, ((PLAYTEST_DURATION_SEC - remainingSec) / PLAYTEST_DURATION_SEC) * 100);
  const complete =
    Boolean(screenshot) &&
    hookNote.trim().length >= MIN_FEEDBACK_LENGTH &&
    fixNote.trim().length >= MIN_FEEDBACK_LENGTH;

  async function addScreenshot(file: Blob | null | undefined) {
    if (!file) return;
    try {
      setScreenshot(await compressImageToWebP(file));
      setError("");
    } catch {
      setError("Could not read that picture. Please try another one.");
    }
  }

  function onPaste(e: ClipboardEvent<HTMLElement>) {
    const image = Array.from(e.clipboardData?.items ?? []).find((it) => it.type.startsWith("image/"));
    if (!image) return;
    e.preventDefault();
    void addScreenshot(image.getAsFile());
  }

  async function send() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/sessions/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: test.id, screenshotDataUrl: screenshot, hookNote, fixNote }),
      });
      const data = (await res.json()) as { boostedGame?: string | null; error?: string };
      if (!res.ok) throw new Error(data.error || "Could not send your feedback.");
      onSent(data.boostedGame ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your feedback.");
      setBusy(false);
    }
  }

  async function cancel() {
    if (!window.confirm("Cancel this test? You will not earn a turn for it.")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/sessions/abandon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: test.id }),
      });
      if (!res.ok) throw new Error();
      onCancelled();
    } catch {
      setError("Could not cancel the test. Please try again.");
      setBusy(false);
    }
  }

  return (
    <section className="ex-panel ex-panel-main" onPaste={onPaste} data-testid="active-test">
      <GameHeading game={test.game} label="You are testing" />

      <div className="ex-look-at">
        <strong>What to look at</strong>
        <p>{test.game.focusPrompt}</p>
      </div>

      <a
        href={test.game.robloxUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-primary btn-lg"
        onClick={() => {
          if (!opened) void startTimer();
        }}
        data-testid="open-game"
      >
        1. Open the game in Roblox ↗
      </a>

      <div role="timer" aria-label="Time left to play">
        <div className="ex-timer-line">
          <span>2. Play for 8 minutes</span>
          <strong>{!opened ? "Starts when you open it" : remainingSec > 0 ? `${formatClock(remainingSec)} left` : "Done ✓"}</strong>
        </div>
        <div className="ex-progress-track">
          <div className="ex-progress-fill" style={{ width: `${donePct}%` }} />
        </div>
      </div>

      <div className="ex-timer-line">
        <span>3. Say what you thought</span>
      </div>

      <button type="button" className="ex-paste-zone" onClick={() => fileRef.current?.click()}>
        {screenshot ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={screenshot} alt="Your screenshot" />
        ) : (
          <>
            <strong>Add a screenshot from the game</strong>
            <span className="muted">Tap to choose one, or paste it here</span>
          </>
        )}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        data-testid="screenshot-input"
        onChange={(e) => void addScreenshot(e.target.files?.[0])}
      />

      <div className="ex-field">
        <label htmlFor="ex-hook">What did you like?</label>
        <textarea
          id="ex-hook"
          className="ex-textarea"
          maxLength={500}
          placeholder="Hatching the first egg felt great"
          value={hookNote}
          onChange={(e) => setHookNote(e.target.value)}
        />
      </div>
      <div className="ex-field">
        <label htmlFor="ex-fix">What was confusing or broken?</label>
        <textarea
          id="ex-fix"
          className="ex-textarea"
          maxLength={500}
          placeholder="I could not find where to upgrade my club"
          value={fixNote}
          onChange={(e) => setFixNote(e.target.value)}
        />
      </div>

      {error ? (
        <div className="ex-alert ex-alert-error ex-modal-error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      <div className="ex-actions">
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={remainingSec > 0 || !complete || busy}
          onClick={() => void send()}
          data-testid="send-feedback"
        >
          {!opened ? "Open the game first" : remainingSec > 0 ? `Send in ${formatClock(remainingSec)}` : busy ? "Sending..." : "Send feedback"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void cancel()}>
          Cancel test
        </button>
      </div>
      {remainingSec === 0 && !complete ? (
        <p className="muted ex-hint">
          Add a screenshot and at least {MIN_FEEDBACK_LENGTH} characters in each box to send.
        </p>
      ) : null}
    </section>
  );
}
