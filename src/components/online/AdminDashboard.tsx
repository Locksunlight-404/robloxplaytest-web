"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import "@/app/app/app.css";

interface QuotaPair {
  used: number;
  limit: number;
}

interface AdminOverviewData {
  generatedAt: number;
  summary: {
    liveRoomsNow: number;
    activeRooms24h: number;
    totalRooms: number;
    totalQueuedNow: number;
    totalActiveNow: number;
    totalGamesCompleted: number;
    totalGamesSkipped: number;
    totalGiftBumps: number;
    totalGiftDiamonds: number;
  };
  quotas: {
    euler: {
      plan: string;
      rpm: QuotaPair;
      rph: QuotaPair;
      rpd: QuotaPair;
      distinctRoomsDay: QuotaPair;
      concurrentWs: QuotaPair;
      errors24h: number;
    };
    supabase: {
      plan: string;
      estimatedRealtimeConns: QuotaPair;
      trackedRows: number;
      dbLimitMb: number;
    };
  };
  rooms: Array<{
    id: number;
    publicId: string;
    username: string;
    connectionState: string;
    isLiveNow: boolean;
    viewerCount: number | null;
    giftBumpEnabled: boolean;
    queuePaused: boolean;
    queuedCount: number;
    activeTitle: string | null;
    activeStatus: string | null;
    gamesPlayed: number;
    giftCount: number;
    giftDiamonds: number;
    createdAt: string;
    updatedAt: string;
  }>;
  history: Array<{
    id: string;
    roomChannel: string;
    title: string;
    submitter: string;
    status: string;
    giftDiamonds: number;
    finishedAt: number;
  }>;
  gifts: Array<{
    id: string;
    roomChannel: string;
    sender: string;
    giftName: string;
    giftCount: number;
    totalDiamonds: number;
    gameTitle: string | null;
    applied: boolean;
    timestamp: number;
  }>;
  eulerLogs: Array<{
    id: number;
    room_id: number | null;
    channel: string;
    status: string;
    error_message: string | null;
    created_at: string;
  }>;
}

function QuotaMeter({ label, pair }: { label: string; pair: QuotaPair }) {
  const pct = Math.min(100, Math.round((pair.used / Math.max(1, pair.limit)) * 100));
  const tone = pct >= 85 ? "crit" : pct >= 60 ? "warn" : "";
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700 }}>
        <span style={{ color: "#cbd5e1" }}>{label}</span>
        <span>
          {pair.used.toLocaleString()} / {pair.limit.toLocaleString()} ({pct}%)
        </span>
      </div>
      <div className="adm-quota-bar">
        <div className={`adm-quota-fill ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function formatWhen(val: string | number): string {
  const ms = typeof val === "number" ? val : new Date(val).getTime();
  if (!Number.isFinite(ms)) return "";
  const sec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return new Date(ms).toLocaleDateString();
}

export function AdminDashboard() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [roomFilter, setRoomFilter] = useState<"all" | "live">("all");
  const [historyTab, setHistoryTab] = useState<"games" | "gifts" | "euler">("games");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview");
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as AdminOverviewData;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/auth")
      .then((r) => r.json())
      .then((j: { authenticated?: boolean }) => {
        const ok = Boolean(j.authenticated);
        setAuthenticated(ok);
        setAuthChecked(true);
        if (ok) void loadOverview();
      })
      .catch(() => setAuthChecked(true));
  }, [loadOverview]);

  useEffect(() => {
    if (!authenticated) return;
    const t = window.setInterval(() => void loadOverview(), 15000);
    return () => window.clearInterval(t);
  }, [authenticated, loadOverview]);

  if (!authChecked) {
    return (
      <div className="oa-page" style={{ display: "grid", placeItems: "center" }}>
        <p style={{ color: "#98a6bd" }}>Checking admin session…</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="oa-page" style={{ display: "grid", placeItems: "center", padding: 20 }}>
        <div className="oa-modal oa-modal-sm" style={{ position: "static" }}>
          <div className="oa-modal-head">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Image src="/brand-icon.svg" alt="" width={32} height={32} />
              <div>
                <h3>RobloxPlaytest Admin</h3>
                <div style={{ fontSize: 12, color: "#98a6bd" }}>Enter your admin key to view live usage &amp; quotas</div>
              </div>
            </div>
          </div>
          <form
            className="oa-modal-body"
            onSubmit={async (e) => {
              e.preventDefault();
              setAuthErr("");
              const res = await fetch("/api/admin/auth", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ secret: password }),
              });
              if (!res.ok) {
                setAuthErr("Invalid admin key.");
                return;
              }
              setPassword("");
              setAuthenticated(true);
              void loadOverview();
            }}
          >
            <label className="oa-field">
              <span>Admin Key (ADMIN_SECRET)</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoFocus
              />
            </label>
            {authErr ? <div style={{ color: "#fda4af", fontSize: 12.5 }}>{authErr}</div> : null}
            <button type="submit" className="oa-btn oa-btn-primary">
              Sign In to Admin Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  const visibleRooms =
    data?.rooms.filter((r) => (roomFilter === "live" ? r.isLiveNow : true)) ?? [];

  return (
    <div className="oa-page">
      <div className="adm-wrap">
        <header className="oa-topbar" style={{ justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Image src="/brand-icon.svg" alt="" width={36} height={36} />
            <div>
              <strong style={{ fontSize: 17, display: "block" }}>RobloxPlaytest Admin Dashboard</strong>
              <span style={{ fontSize: 12, color: "#98a6bd" }}>
                Live rooms, global history, gifts &amp; EulerStream / Supabase quotas
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Link href="/app" className="oa-btn oa-btn-sm">
              Open Web App
            </Link>
            <button type="button" className="oa-btn oa-btn-primary oa-btn-sm" onClick={() => void loadOverview()}>
              {loading ? "Refreshing…" : "Refresh Now"}
            </button>
            <button
              type="button"
              className="oa-btn oa-btn-ghost oa-btn-sm"
              onClick={async () => {
                await fetch("/api/admin/auth", { method: "DELETE" });
                setAuthenticated(false);
                setData(null);
              }}
            >
              Sign Out
            </button>
          </div>
        </header>

        {!data ? (
          <div className="oa-empty">Loading live metrics from Supabase…</div>
        ) : (
          <>
            {/* KPI SUMMARY */}
            <section className="adm-kpi-grid">
              <div className="adm-kpi">
                <div className="adm-kpi-label">Live Rooms Now</div>
                <div className="adm-kpi-val" style={{ color: "#86efac" }}>
                  {data.summary.liveRoomsNow}
                </div>
                <div className="adm-kpi-sub">{data.summary.activeRooms24h} active in last 24h</div>
              </div>
              <div className="adm-kpi">
                <div className="adm-kpi-label">Total Rooms</div>
                <div className="adm-kpi-val">{data.summary.totalRooms}</div>
                <div className="adm-kpi-sub">
                  {data.summary.totalQueuedNow} queued · {data.summary.totalActiveNow} active right now
                </div>
              </div>
              <div className="adm-kpi">
                <div className="adm-kpi-label">Games Played</div>
                <div className="adm-kpi-val">{data.summary.totalGamesCompleted}</div>
                <div className="adm-kpi-sub">{data.summary.totalGamesSkipped} skipped / timed out</div>
              </div>
              <div className="adm-kpi">
                <div className="adm-kpi-label">Gift Bumps</div>
                <div className="adm-kpi-val" style={{ color: "#fde68a" }}>
                  {data.summary.totalGiftDiamonds.toLocaleString()} 💎
                </div>
                <div className="adm-kpi-sub">{data.summary.totalGiftBumps} total gift bump events</div>
              </div>
            </section>

            {/* QUOTA MONITORS */}
            <section className="oa-grid-2">
              <div className="oa-panel" style={{ padding: 16, gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2 style={{ margin: 0, fontSize: 15 }}>EulerStream Quotas ({data.quotas.euler.plan})</h2>
                  <span className={`oa-pill ${data.quotas.euler.errors24h > 0 ? "oa-pill-out" : "oa-pill-play"}`}>
                    {data.quotas.euler.errors24h} errors (24h)
                  </span>
                </div>
                <QuotaMeter label="Concurrent LIVE WebSockets" pair={data.quotas.euler.concurrentWs} />
                <QuotaMeter label="Requests / Minute" pair={data.quotas.euler.rpm} />
                <QuotaMeter label="Requests / Hour" pair={data.quotas.euler.rph} />
                <QuotaMeter label="Requests / Day" pair={data.quotas.euler.rpd} />
                <QuotaMeter label="Distinct LIVE Rooms / Day" pair={data.quotas.euler.distinctRoomsDay} />
              </div>

              <div className="oa-panel" style={{ padding: 16, gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2 style={{ margin: 0, fontSize: 15 }}>Supabase &amp; Vercel Health ({data.quotas.supabase.plan})</h2>
                  <span className="oa-pill oa-pill-play">eu-west-2</span>
                </div>
                <QuotaMeter
                  label="Est. Active Realtime Connections (Dashboard + OBS + Mobile)"
                  pair={data.quotas.supabase.estimatedRealtimeConns}
                />
                <div style={{ fontSize: 13, color: "#cbd5e1", display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
                  <div>
                    Tracked Database Rows: <strong>{data.quotas.supabase.trackedRows.toLocaleString()}</strong> (Free tier limit: {data.quotas.supabase.dbLimitMb} MB)
                  </div>
                  <div style={{ color: "#98a6bd", fontSize: 12 }}>
                    Live chat uses ephemeral Supabase Realtime Broadcast so normal viewer chat consumes 0 DB rows.
                  </div>
                  <div style={{ color: "#98a6bd", fontSize: 12 }}>
                    Last refreshed: {new Date(data.generatedAt).toLocaleTimeString()} (auto-refreshes every 15s)
                  </div>
                </div>
              </div>
            </section>

            {/* CURRENT & RECENT ROOMS */}
            <section className="oa-panel">
              <div className="oa-panel-head">
                <h2>Current &amp; Recent Rooms ({visibleRooms.length})</h2>
                <div className="oa-tabs">
                  <button
                    type="button"
                    className={`oa-tab ${roomFilter === "all" ? "active" : ""}`}
                    onClick={() => setRoomFilter("all")}
                  >
                    All Rooms
                  </button>
                  <button
                    type="button"
                    className={`oa-tab ${roomFilter === "live" ? "active" : ""}`}
                    onClick={() => setRoomFilter("live")}
                  >
                    Live Now ({data.summary.liveRoomsNow})
                  </button>
                </div>
              </div>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>TikTok Channel</th>
                      <th>Status</th>
                      <th>Active Game</th>
                      <th>Queued</th>
                      <th>Played</th>
                      <th>Gift Bumps</th>
                      <th>Last Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRooms.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: "center", color: "#98a6bd", padding: 20 }}>
                          No rooms matching this filter yet.
                        </td>
                      </tr>
                    ) : (
                      visibleRooms.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <strong>@{r.username}</strong>
                            <div style={{ fontSize: 11, color: "#6f7f99" }}>{r.publicId}</div>
                          </td>
                          <td>
                            <span className={`oa-pill ${r.isLiveNow ? "oa-pill-play" : "oa-pill-muted"}`}>
                              {r.isLiveNow
                                ? `LIVE${r.viewerCount !== null ? ` · ${r.viewerCount}` : ""}`
                                : r.connectionState}
                            </span>
                          </td>
                          <td>{r.activeTitle || <span style={{ color: "#6f7f99" }}>Idle</span>}</td>
                          <td>{r.queuedCount}</td>
                          <td>{r.gamesPlayed}</td>
                          <td>
                            {r.giftDiamonds > 0 ? (
                              <span className="oa-pill oa-pill-gift">
                                🎁 {r.giftDiamonds.toLocaleString()} 💎 ({r.giftCount})
                              </span>
                            ) : (
                              <span style={{ color: "#6f7f99" }}>{r.giftBumpEnabled ? "ON (0)" : "OFF"}</span>
                            )}
                          </td>
                          <td style={{ color: "#98a6bd" }}>{formatWhen(r.updatedAt)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* GLOBAL HISTORY / GIFTS / EULER LOGS */}
            <section className="oa-panel">
              <div className="oa-panel-head">
                <div className="oa-tabs">
                  <button
                    type="button"
                    className={`oa-tab ${historyTab === "games" ? "active" : ""}`}
                    onClick={() => setHistoryTab("games")}
                  >
                    Played History ({data.history.length})
                  </button>
                  <button
                    type="button"
                    className={`oa-tab ${historyTab === "gifts" ? "active" : ""}`}
                    onClick={() => setHistoryTab("gifts")}
                  >
                    Gift Bumps ({data.gifts.length})
                  </button>
                  <button
                    type="button"
                    className={`oa-tab ${historyTab === "euler" ? "active" : ""}`}
                    onClick={() => setHistoryTab("euler")}
                  >
                    EulerStream Calls (24h: {data.eulerLogs.length})
                  </button>
                </div>
              </div>

              <div className="adm-table-wrap">
                {historyTab === "games" ? (
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Game</th>
                        <th>Requested By</th>
                        <th>Room</th>
                        <th>Outcome</th>
                        <th>Gift Boost</th>
                        <th>When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.history.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: "center", color: "#98a6bd", padding: 20 }}>
                            No completed games recorded yet.
                          </td>
                        </tr>
                      ) : (
                        data.history.map((h) => (
                          <tr key={h.id}>
                            <td><strong>{h.title}</strong></td>
                            <td>@{h.submitter}</td>
                            <td>@{h.roomChannel}</td>
                            <td>
                              <span className={`oa-pill ${h.status === "completed" ? "oa-pill-play" : "oa-pill-out"}`}>
                                {h.status}
                              </span>
                            </td>
                            <td>{h.giftDiamonds > 0 ? `${h.giftDiamonds.toLocaleString()} 💎` : "—"}</td>
                            <td style={{ color: "#98a6bd" }}>{formatWhen(h.finishedAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : historyTab === "gifts" ? (
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Gifter</th>
                        <th>Gift &amp; Weight</th>
                        <th>Game</th>
                        <th>Room</th>
                        <th>When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.gifts.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: "center", color: "#98a6bd", padding: 20 }}>
                            No gift bumps recorded yet.
                          </td>
                        </tr>
                      ) : (
                        data.gifts.map((g) => (
                          <tr key={g.id}>
                            <td><strong>@{g.sender}</strong></td>
                            <td>
                              <span className="oa-pill oa-pill-gift">
                                🎁 {g.giftCount > 1 ? `${g.giftCount}× ` : ""}
                                {g.giftName} ({g.totalDiamonds.toLocaleString()} 💎)
                              </span>
                            </td>
                            <td>{g.gameTitle || "Waiting for !play"}</td>
                            <td>@{g.roomChannel}</td>
                            <td style={{ color: "#98a6bd" }}>{formatWhen(g.timestamp)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Channel</th>
                        <th>Status</th>
                        <th>Message</th>
                        <th>When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.eulerLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ textAlign: "center", color: "#98a6bd", padding: 20 }}>
                            No EulerStream token mints in the last 24 hours.
                          </td>
                        </tr>
                      ) : (
                        data.eulerLogs.map((l) => (
                          <tr key={l.id}>
                            <td><strong>@{l.channel}</strong></td>
                            <td>
                              <span className={`oa-pill ${l.status === "ok" ? "oa-pill-play" : "oa-pill-out"}`}>
                                {l.status}
                              </span>
                            </td>
                            <td style={{ color: l.error_message ? "#fda4af" : "#98a6bd" }}>
                              {l.error_message || "JWT issued"}
                            </td>
                            <td style={{ color: "#98a6bd" }}>{formatWhen(l.created_at)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
