"use client";

import { useEffect, useState } from "react";
import { getBrowserSupabase } from "@/lib/online/browserClient";
import type { PublicSnapshot } from "@/lib/online/types";

function formatElapsed(ts: number, offsetMs: number): string {
  const totalSec = Math.max(0, Math.floor((Date.now() + offsetMs - ts) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = String(totalSec % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function OnlineOverlay({
  publicId,
  initialTransparent = false,
}: {
  publicId: string;
  initialTransparent?: boolean;
}) {
  const [state, setState] = useState<PublicSnapshot | null>(null);
  const [offsetMs, setOffsetMs] = useState<number>(0);
  const [nowTick, setNowTick] = useState<number>(0);
  const transparent = initialTransparent;

  useEffect(() => {
    if (transparent) {
      document.documentElement.style.background = "transparent";
      document.body.style.background = "transparent";
    }
  }, [transparent]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`/api/rooms/state?publicId=${encodeURIComponent(publicId)}`);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { state?: PublicSnapshot };
        if (data.state && !cancelled) {
          setState(data.state);
          setOffsetMs(data.state.serverNow - Date.now());
        }
      } catch {
        // ignore
      }
    }

    void load();
    const poll = window.setInterval(() => void load(), 15000);
    const tick = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [publicId]);

  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb || !publicId) return;
    const ch = sb
      .channel(`room:${publicId}`)
      .on("broadcast", { event: "room_update" }, ({ payload }) => {
        const p = payload as { snapshot?: PublicSnapshot };
        if (p?.snapshot) {
          setState(p.snapshot);
          setOffsetMs(p.snapshot.serverNow - Date.now());
        }
      })
      .subscribe();
    return () => {
      void sb.removeChannel(ch);
    };
  }, [publicId]);

  const active = state?.active ?? null;
  const settings = state?.settings;
  const remSec =
    active?.status === "waiting_here" && active.timerEndsAt
      ? Math.max(0, Math.ceil((active.timerEndsAt - (nowTick + offsetMs)) / 1000))
      : 0;

  return (
    <div
      style={{
        minHeight: "100vh",
        height: "100vh",
        padding: 12,
        background: transparent ? "transparent" : "#0b0e14",
        color: "#f8fafc",
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          borderRadius: 18,
          padding: 14,
          background: transparent ? "rgba(11, 16, 26, 0.86)" : "#121722",
          border: `2px solid ${
            active?.status === "playing"
              ? "rgba(34,197,94,0.75)"
              : active?.status === "waiting_here"
                ? "rgba(245,158,11,0.75)"
                : active?.status === "timed_out"
                  ? "rgba(244,63,94,0.75)"
                  : "rgba(255,255,255,0.16)"
          }`,
          overflow: "hidden",
        }}
      >
        {/* TOP ACTIVE CARD */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 14,
              overflow: "hidden",
              background: "#182030",
              flexShrink: 0,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active?.robloxGame?.iconUrl || "/brand-icon.svg"}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  padding: "3px 9px",
                  borderRadius: 999,
                  background:
                    active?.status === "playing"
                      ? "rgba(34,197,94,0.22)"
                      : active?.status === "waiting_here"
                        ? "rgba(245,158,11,0.22)"
                        : active?.status === "timed_out"
                          ? "rgba(244,63,94,0.22)"
                          : "rgba(56,189,248,0.2)",
                  color:
                    active?.status === "playing"
                      ? "#86efac"
                      : active?.status === "waiting_here"
                        ? "#fde68a"
                        : active?.status === "timed_out"
                          ? "#fda4af"
                          : "#7dd3fc",
                }}
              >
                {!active
                  ? settings?.queuePaused
                    ? "QUEUE PAUSED"
                    : "ROBLOX QUEUE OPEN"
                  : active.status === "waiting_here"
                    ? `TYPE ${settings?.hereCommand || "!here"} NOW`
                    : active.status === "playing"
                      ? "NOW PLAYING ✓"
                      : "NO RESPONSE"}
              </span>
              {active?.status === "playing" && active.confirmedAt ? (
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: "#86efac",
                    background: "rgba(34,197,94,0.18)",
                    padding: "2px 9px",
                    borderRadius: 999,
                  }}
                >
                  ⏱ {formatElapsed(active.confirmedAt, offsetMs)}
                </span>
              ) : null}
            </div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 900,
                marginTop: 4,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {active
                ? active.displayTitle
                : settings?.queuePaused
                  ? settings.queuePauseNote || "New entries paused"
                  : `Type ${settings?.playCommand || "!play"} <game>`}
            </div>
            <div style={{ fontSize: 13, color: "#cbd5e1", marginTop: 2 }}>
              {active
                ? `Requested by @${active.submitter.uniqueId}`
                : `${state?.queue.length ?? 0} waiting in queue`}
            </div>
            {active &&
            (active.lookupStatus === "unmatched" || active.lookupStatus === "error") &&
            (active.status !== "timed_out" || Boolean(active.urlRequestedAt)) ? (
              <div
                style={{
                  marginTop: 6,
                  padding: "4px 9px",
                  borderRadius: 8,
                  background: "rgba(245,158,11,0.2)",
                  border: "1px solid rgba(245,158,11,0.5)",
                  color: "#fef08a",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                @{active.submitter.uniqueId} — paste Roblox URL or Place/Experience ID in chat!
              </div>
            ) : null}
          </div>
          {active?.status === "waiting_here" ? (
            <div
              style={{
                minWidth: 58,
                textAlign: "center",
                padding: "6px 10px",
                borderRadius: 12,
                background: "rgba(245,158,11,0.2)",
                border: "1px solid rgba(245,158,11,0.55)",
              }}
            >
              <div style={{ fontSize: 24, fontWeight: 900, color: "#fde68a", lineHeight: 1 }}>{remSec}</div>
              <div style={{ fontSize: 10, color: "#fcd34d", fontWeight: 700 }}>SEC</div>
            </div>
          ) : null}
        </div>

        {/* JOIN BAR */}
        {active ? (
          <div
            style={{
              marginTop: 10,
              padding: "6px 10px",
              borderRadius: 10,
              textAlign: "center",
              fontSize: 13,
              fontWeight: 700,
              background: settings?.queuePaused ? "rgba(245,158,11,0.16)" : "rgba(56,189,248,0.14)",
              border: `1px solid ${settings?.queuePaused ? "rgba(245,158,11,0.5)" : "rgba(56,189,248,0.4)"}`,
              color: settings?.queuePaused ? "#fef3c7" : "#e0f2fe",
              flexShrink: 0,
            }}
          >
            {settings?.queuePaused
              ? `QUEUE PAUSED — ${settings.queuePauseNote || "Not accepting new entries right now"}`
              : `Type ${settings?.playCommand || "!play"} followed by Game - Creator or Roblox URL`}
          </div>
        ) : null}

        {/* QUEUE LIST */}
        {state && state.queue.length > 0 ? (
          <div
            style={{
              marginTop: 10,
              paddingTop: 10,
              borderTop: "1px solid rgba(255,255,255,0.12)",
              flex: 1,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, fontWeight: 800 }}>
              <span style={{ textTransform: "uppercase", letterSpacing: "0.06em", color: "#cbd5e1" }}>
                Up Next in Queue
              </span>
              <span style={{ background: "rgba(56,189,248,0.2)", color: "#e0f2fe", padding: "2px 9px", borderRadius: 999 }}>
                {state.queue.length} in queue
              </span>
            </div>
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 7 }}>
              {state.queue.map((item, idx) => (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "8px 10px",
                    borderRadius: 11,
                    background:
                      (item.giftDiamonds || 0) > 0
                        ? "linear-gradient(90deg, rgba(245,158,11,0.2), rgba(255,255,255,0.08) 55%)"
                        : "rgba(255,255,255,0.08)",
                    border: `1px solid ${(item.giftDiamonds || 0) > 0 ? "rgba(245,158,11,0.65)" : "rgba(255,255,255,0.14)"}`,
                  }}
                >
                  <span style={{ fontWeight: 900, color: "#38bdf8", minWidth: 26 }}>#{idx + 1}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.robloxGame?.iconUrl || "/brand-icon.svg"}
                    alt=""
                    style={{ width: 38, height: 38, borderRadius: 9, objectFit: "cover", flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {item.displayTitle}
                    </div>
                    <div style={{ fontSize: 12, color: "#cbd5e1", display: "flex", alignItems: "center", gap: 6 }}>
                      <span>@{item.submitter.uniqueId}</span>
                      {(item.giftDiamonds || 0) > 0 ? (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            padding: "1px 7px",
                            borderRadius: 999,
                            background: "rgba(245,158,11,0.28)",
                            color: "#fef3c7",
                          }}
                        >
                          🎁 {Number(item.giftDiamonds).toLocaleString()} 💎
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
