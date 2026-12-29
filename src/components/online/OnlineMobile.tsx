"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserSupabase } from "@/lib/online/browserClient";
import type { ChatFeedItem, PublicSnapshot } from "@/lib/online/types";
import "@/app/app/app.css";

function formatElapsed(ts: number, offsetMs: number): string {
  const totalSec = Math.max(0, Math.floor((Date.now() + offsetMs - ts) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function OnlineMobile() {
  const [secret, setSecret] = useState<string>("");
  const [state, setState] = useState<PublicSnapshot | null>(null);
  const [chat, setChat] = useState<ChatFeedItem[]>([]);
  const [offsetMs, setOffsetMs] = useState<number>(0);
  const [nowTick, setNowTick] = useState<number>(0);
  const [view, setView] = useState<"split" | "chat" | "queue" | "gifts">("split");
  const [synced, setSynced] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [toast, setToast] = useState<string>("");
  const chatBoxRef = useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2200);
  };

  const appendChat = useCallback((events: ChatFeedItem[] | undefined) => {
    if (!events || events.length === 0) return;
    setChat((prev) => {
      const seen = new Set(prev.map((c) => c.id));
      const next = [...prev];
      for (const e of events) {
        if (!seen.has(e.id)) {
          seen.add(e.id);
          next.push(e);
        }
      }
      return next.slice(-150);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function bootMobile() {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      let resolved = (hashParams.get("secret") || "").trim();
      if (resolved.length < 24) {
        try {
          const raw = window.localStorage.getItem("rp_online_room_v1");
          if (raw) {
            const parsed = JSON.parse(raw) as { hostSecret?: string };
            if (parsed.hostSecret) resolved = parsed.hostSecret;
          }
        } catch {
          // ignore
        }
      }

      if (resolved.length < 24) {
        if (!cancelled) {
          setError("Scan the QR code from Open on Mobile inside the Dashboard to link your phone.");
        }
        return;
      }

      try {
        const res = await fetch("/api/rooms/state", {
          headers: { "x-room-host-secret": resolved },
        });
        if (cancelled) return;
        if (!res.ok) {
          setError("Could not find that room. Re-scan the QR code from your Dashboard.");
          return;
        }
        const data = (await res.json()) as { state: PublicSnapshot };
        setSecret(resolved);
        setState(data.state);
        setOffsetMs(data.state.serverNow - Date.now());
        setError("");
      } catch {
        if (!cancelled) setError("Network error loading room.");
      }
    }

    void bootMobile();
    const tick = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => {
      cancelled = true;
      window.clearInterval(tick);
    };
  }, []);

  const publicId = state?.publicId ?? "";
  useEffect(() => {
    if (!publicId) return;
    const sb = getBrowserSupabase();
    if (!sb) return;
    const ch = sb
      .channel(`room:${publicId}`)
      .on("broadcast", { event: "room_update" }, ({ payload }) => {
        const p = payload as { snapshot?: PublicSnapshot; chatEvents?: ChatFeedItem[] };
        if (p?.snapshot) {
          setState(p.snapshot);
          setOffsetMs(p.snapshot.serverNow - Date.now());
        }
        appendChat(p?.chatEvents);
      })
      .on("broadcast", { event: "chat_only" }, ({ payload }) => {
        const p = payload as { chatEvents?: ChatFeedItem[] };
        appendChat(p?.chatEvents);
      })
      .subscribe((st) => setSynced(st === "SUBSCRIBED"));

    return () => {
      void sb.removeChannel(ch);
    };
  }, [publicId, appendChat]);

  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [chat]);

  const sendAction = async (payload: Record<string, unknown>) => {
    if (!secret) return;
    const res = await fetch("/api/rooms/action", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-room-host-secret": secret },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      state?: PublicSnapshot;
      chatEvents?: ChatFeedItem[];
      error?: string;
    };
    if (!res.ok) {
      showToast(data.error || "Action failed");
      return;
    }
    if (data.state) {
      setState(data.state);
      setOffsetMs(data.state.serverNow - Date.now());
    }
    appendChat(data.chatEvents);
  };

  if (error) {
    return (
      <div className="oa-page" style={{ display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
        <div className="oa-panel" style={{ padding: 22, maxWidth: 400 }}>
          <Image src="/brand-icon.svg" alt="" width={44} height={44} style={{ margin: "0 auto 10px" }} />
          <h2 style={{ margin: "0 0 8px" }}>Mobile Remote</h2>
          <p style={{ margin: 0, color: "#98a6bd", fontSize: 13.5 }}>{error}</p>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="oa-page" style={{ display: "grid", placeItems: "center", padding: 24 }}>
        <p style={{ color: "#98a6bd" }}>Connecting to your room…</p>
      </div>
    );
  }

  const active = state.active;
  const nextItem = state.queue[0] ?? null;
  const remSec =
    active?.status === "waiting_here" && active.timerEndsAt
      ? Math.max(0, Math.ceil((active.timerEndsAt - (nowTick + offsetMs)) / 1000))
      : 0;

  return (
    <div
      style={{
        height: "100dvh",
        maxWidth: 680,
        margin: "0 auto",
        padding: 10,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        background: "#0b0e14",
        color: "#f3f6fc",
        overflow: "hidden",
      }}
    >
      {/* TOP BAR */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          padding: "8px 10px",
          background: "#121722",
          border: "1px solid rgba(255,255,255,0.09)",
          borderRadius: 12,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <Image src="/brand-icon.svg" alt="" width={26} height={26} />
          <strong style={{ fontSize: 13.5 }}>RobloxPlaytest</strong>
          <span
            className={`oa-pill ${state.tiktok.state === "connected" ? "oa-pill-play" : "oa-pill-muted"}`}
          >
            {state.tiktok.state === "connected" ? `LIVE @${state.tiktok.username}` : "Offline"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            className={`oa-btn oa-btn-sm ${state.settings.queuePaused ? "oa-btn-warn" : "oa-btn-ghost"}`}
            onClick={() => void sendAction({ type: "pause", paused: !state.settings.queuePaused })}
          >
            {state.settings.queuePaused ? "Resume" : "Pause"}
          </button>
          <span className={`oa-pill ${synced ? "oa-pill-play" : "oa-pill-wait"}`}>
            {synced ? "Synced" : "…"}
          </span>
        </div>
      </header>

      {/* COMPACT HERO */}
      <section className={`oa-hero ${active ? `oa-hero-${active.status}` : ""}`} style={{ padding: 11 }}>
        {!active ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: "block", fontSize: 14 }}>
                {nextItem ? "Ready for next game" : "Waiting for requests"}
              </strong>
              <span style={{ fontSize: 12, color: "#98a6bd" }}>
                {nextItem ? `Up next: ${nextItem.displayTitle}` : `Viewers type ${state.settings.playCommand} <game>`}
              </span>
            </div>
            {nextItem ? (
              <button
                type="button"
                className="oa-btn oa-btn-primary oa-btn-sm"
                onClick={() => void sendAction({ type: "activate", id: nextItem.id })}
              >
                Start Next →
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={active.robloxGame?.iconUrl || "/brand-icon.svg"}
                alt=""
                style={{ width: 48, height: 48, borderRadius: 11, objectFit: "cover", flexShrink: 0 }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <span
                    className={`oa-pill ${
                      active.status === "playing"
                        ? "oa-pill-play"
                        : active.status === "waiting_here"
                          ? "oa-pill-wait"
                          : "oa-pill-out"
                    }`}
                  >
                    {active.status === "playing"
                      ? "NOW PLAYING"
                      : active.status === "waiting_here"
                        ? `WAIT ${state.settings.hereCommand} · ${remSec}s`
                        : "TIMED OUT"}
                  </span>
                  {active.status === "playing" && active.confirmedAt ? (
                    <span className="oa-pill oa-pill-play">⏱ {formatElapsed(active.confirmedAt, offsetMs)}</span>
                  ) : null}
                  {(active.giftDiamonds || 0) > 0 ? (
                    <span className="oa-pill oa-pill-gift">🎁 {Number(active.giftDiamonds).toLocaleString()} 💎</span>
                  ) : null}
                </div>
                <div style={{ fontWeight: 800, fontSize: 15, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {active.displayTitle}
                </div>
                <div style={{ fontSize: 12, color: "#98a6bd" }}>@{active.submitter.uniqueId}</div>
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 9 }}>
              <button
                type="button"
                className={`oa-btn oa-btn-sm ${active.status === "playing" ? "oa-btn-success" : "oa-btn-primary"}`}
                style={{ flex: 1 }}
                onClick={() => void sendAction({ type: "next" })}
              >
                {nextItem ? "Next Game →" : "Finish"}
              </button>
              {active.status !== "playing" ? (
                <>
                  <button type="button" className="oa-btn oa-btn-sm" onClick={() => void sendAction({ type: "confirm" })}>
                    Confirm
                  </button>
                  <button type="button" className="oa-btn oa-btn-sm" onClick={() => void sendAction({ type: "retry" })}>
                    Retry
                  </button>
                </>
              ) : null}
              {active.lookupStatus === "unmatched" || active.lookupStatus === "error" ? (
                <button
                  type="button"
                  className="oa-btn oa-btn-warn oa-btn-sm"
                  onClick={() =>
                    void sendAction({ type: "ask_url", id: active.id }).then(() =>
                      showToast("Shown Ask for URL on overlay"),
                    )
                  }
                >
                  Ask URL
                </button>
              ) : null}
            </div>
          </>
        )}
      </section>

      {/* TABS */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 5, flexShrink: 0 }}>
        {(
          [
            ["split", "Queue + Chat"],
            ["chat", "TikTok Chat"],
            ["queue", `Queue (${state.queue.length})`],
            ["gifts", `Gifts (${state.gifts.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`oa-tab ${view === id ? "active" : ""}`}
            style={{ justifyContent: "center", padding: "7px 4px", fontSize: 11.5 }}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* PANELS */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 8, overflow: "hidden" }}>
        {view === "split" || view === "queue" ? (
          <section className="oa-panel" style={{ flex: view === "split" ? 0.95 : 1, minHeight: 0 }}>
            <div className="oa-panel-head" style={{ padding: "7px 11px" }}>
              <h2 style={{ fontSize: 12, textTransform: "uppercase" }}>Up Next in Queue</h2>
              <span style={{ fontSize: 11, color: "#6f7f99" }}>Tap to start</span>
            </div>
            <div className="oa-scroll" style={{ padding: 8 }}>
              {state.queue.length === 0 ? (
                <div className="oa-empty">Queue empty.</div>
              ) : (
                state.queue.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`oa-q-card ${(item.giftDiamonds || 0) > 0 ? "has-gift" : ""}`}
                    style={{ padding: "7px 9px" }}
                    onClick={() => void sendAction({ type: "activate", id: item.id })}
                  >
                    <span className="oa-pos">#{idx + 1}</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.robloxGame?.iconUrl || "/brand-icon.svg"}
                      alt=""
                      style={{ width: 34, height: 34, borderRadius: 8, objectFit: "cover", flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {item.displayTitle}
                      </div>
                      <div style={{ fontSize: 11.5, color: "#98a6bd", display: "flex", gap: 6, alignItems: "center" }}>
                        <span>@{item.submitter.uniqueId}</span>
                        {(item.giftDiamonds || 0) > 0 ? (
                          <span className="oa-pill oa-pill-gift">🎁 {Number(item.giftDiamonds).toLocaleString()} 💎</span>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="oa-btn oa-btn-danger oa-btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        void sendAction({ type: "remove_queued", id: item.id });
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        ) : null}

        {view === "split" || view === "chat" ? (
          <section className="oa-panel" style={{ flex: view === "split" ? 1.15 : 1, minHeight: 0 }}>
            <div className="oa-panel-head" style={{ padding: "7px 11px" }}>
              <h2 style={{ fontSize: 12, textTransform: "uppercase" }}>Live TikTok Chat</h2>
              <span style={{ fontSize: 11, color: "#6f7f99" }}>
                {state.settings.playCommand} · {state.settings.hereCommand}
              </span>
            </div>
            <div ref={chatBoxRef} className="oa-scroll" style={{ padding: 8 }}>
              {chat.length === 0 ? (
                <div className="oa-empty">Live TikTok chat, !play requests, !here check-ins, and gifts will stream here.</div>
              ) : (
                chat.map((c) => (
                  <div key={c.id} className={`oa-chat-entry kind-${c.kind}`}>
                    {c.user ? <strong>@{c.user.uniqueId}: </strong> : null}
                    <span>{c.text}</span>
                    {c.note ? <div style={{ fontSize: 11, color: "#98a6bd" }}>{c.note}</div> : null}
                  </div>
                ))
              )}
            </div>
          </section>
        ) : null}

        {view === "gifts" ? (
          <section className="oa-panel" style={{ flex: 1, minHeight: 0 }}>
            <div className="oa-panel-head" style={{ padding: "7px 11px" }}>
              <h2 style={{ fontSize: 12, textTransform: "uppercase" }}>Gift Bumps</h2>
              <span style={{ fontSize: 11, color: "#98a6bd" }}>
                {state.settings.giftBumpEnabled ? "ON" : "OFF"}
              </span>
            </div>
            <div className="oa-scroll" style={{ padding: 8 }}>
              {state.gifts.length === 0 ? (
                <div className="oa-empty">No TikTok gifts yet.</div>
              ) : (
                state.gifts.map((rec) => (
                  <div key={rec.id} className="oa-gift-row">
                    <div className="oa-gift-main">
                      <strong>@{rec.sender.uniqueId}</strong>
                      <span className="oa-pill oa-pill-gift">
                        🎁 {rec.giftCount > 1 ? `${rec.giftCount}× ` : ""}
                        {rec.giftName} ({rec.totalDiamonds.toLocaleString()} 💎)
                      </span>
                      <span style={{ color: "#7dd3fc", fontWeight: 700 }}>
                        {rec.gameTitle || `Waiting for ${state.settings.playCommand}…`}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        ) : null}
      </div>

      {toast ? <div className="oa-toast">{toast}</div> : null}
    </div>
  );
}
