"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  copyTextToClipboard,
  getBrowserSupabase,
  parseEulerWsFrame,
  playSoundCue,
} from "@/lib/online/browserClient";
import type {
  AppSettings,
  ChatFeedItem,
  PublicSnapshot,
  QueueItem,
  RobloxGameMatch,
  SoundCue,
  TikTokStatus,
} from "@/lib/online/types";
import "@/app/app/app.css";

const ROOM_STORAGE_KEY = "rp_online_room_v1";

function formatElapsed(ts: number, offsetMs: number): string {
  const totalSec = Math.max(0, Math.floor((Date.now() + offsetMs - ts) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = String(totalSec % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

function formatRelative(ts: number, offsetMs: number): string {
  const sec = Math.max(0, Math.floor((Date.now() + offsetMs - ts) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  return `${Math.floor(min / 60)}h ago`;
}

export function OnlineDashboard() {
  const [hostSecret, setHostSecret] = useState<string>("");
  const [state, setState] = useState<PublicSnapshot | null>(null);
  const [chat, setChat] = useState<ChatFeedItem[]>([]);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);
  const [nowTick, setNowTick] = useState<number>(0);
  const [rtSynced, setRtSynced] = useState<boolean>(false);

  const [usernameInput, setUsernameInput] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"queue" | "history">("queue");
  const [pauseNoteInput, setPauseNoteInput] = useState<string>("");
  const [errorBanner, setErrorBanner] = useState<string>("");
  const [toast, setToast] = useState<string>("");
  const [simOpen, setSimOpen] = useState<boolean>(false);
  const [simUser, setSimUser] = useState<string>("tester1");
  const [simMsg, setSimMsg] = useState<string>("");

  // Modals
  const [addGameOpen, setAddGameOpen] = useState<boolean>(false);
  const [addQuery, setAddQuery] = useState<string>("");
  const [addUser, setAddUser] = useState<string>("streamer");

  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsDraft, setSettingsDraft] = useState<AppSettings | null>(null);

  const [mobileModalOpen, setMobileModalOpen] = useState<boolean>(false);
  const [mobileQrUrl, setMobileQrUrl] = useState<string>("");

  const [matchItem, setMatchItem] = useState<QueueItem | null>(null);
  const [matchQuery, setMatchQuery] = useState<string>("");
  const [matchResults, setMatchResults] = useState<RobloxGameMatch[]>([]);
  const [matchPage, setMatchPage] = useState<number>(0);
  const [matchSessionId, setMatchSessionId] = useState<string>("");
  const [matchHasNext, setMatchHasNext] = useState<boolean>(false);
  const [matchHasPrev, setMatchHasPrev] = useState<boolean>(false);
  const [matchLoading, setMatchLoading] = useState<boolean>(false);

  // 3-step Setup Wizard
  const [wizardOpen, setWizardOpen] = useState<boolean>(false);
  const [wizStep, setWizStep] = useState<1 | 2 | 3>(1);
  const [wizUsername, setWizUsername] = useState<string>("");
  const [wizAutoRotate, setWizAutoRotate] = useState<boolean>(false);
  const [wizGiftBump, setWizGiftBump] = useState<boolean>(false);
  const [wizPlayCmd, setWizPlayCmd] = useState<string>("!play");
  const [wizHereCmd, setWizHereCmd] = useState<string>("!here");
  const [wizShowObs, setWizShowObs] = useState<boolean>(false);

  const eulerWsRef = useRef<WebSocket | null>(null);
  const rtChannelRef = useRef<ReturnType<NonNullable<ReturnType<typeof getBrowserSupabase>>["channel"]> | null>(null);
  const hostSecretRef = useRef<string>("");
  const stateRef = useRef<PublicSnapshot | null>(null);
  const onboardingCheckedRef = useRef<boolean>(false);
  const expireFiredForIdRef = useRef<string>("");
  const chatBoxRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    hostSecretRef.current = hostSecret;
  }, [hostSecret]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2600);
  }, []);

  const appendChatEvents = useCallback((events: ChatFeedItem[] | undefined) => {
    if (!events || events.length === 0) return;
    setChat((prev) => {
      const seen = new Set(prev.map((c) => c.id));
      const merged = [...prev];
      for (const e of events) {
        if (!seen.has(e.id)) {
          seen.add(e.id);
          merged.push(e);
        }
      }
      return merged.slice(-150);
    });
  }, []);

  const applySnapshot = useCallback(
    (snap: PublicSnapshot, sound?: SoundCue, chatEvents?: ChatFeedItem[]) => {
      setState(snap);
      setServerOffsetMs(snap.serverNow - Date.now());
      if (snap.settings.tiktokUsername && !usernameInput) {
        setUsernameInput(snap.settings.tiktokUsername);
      }
      setPauseNoteInput((prev) => (prev ? prev : snap.settings.queuePauseNote || ""));
      appendChatEvents(chatEvents);
      if (sound) {
        playSoundCue(sound, snap.settings.soundEnabled);
      }
      if (!onboardingCheckedRef.current) {
        onboardingCheckedRef.current = true;
        if (snap.settings.onboardingCompleted === false) {
          setWizUsername(snap.settings.tiktokUsername || "");
          setWizAutoRotate(Boolean(snap.settings.autoAdvanceOnTimeout));
          setWizGiftBump(Boolean(snap.settings.giftBumpEnabled));
          setWizPlayCmd(snap.settings.playCommand || "!play");
          setWizHereCmd(snap.settings.hereCommand || "!here");
          setWizShowObs(false);
          setWizStep(1);
          setWizardOpen(true);
        }
      }
    },
    [appendChatEvents, usernameInput],
  );

  const callAction = useCallback(
    async (payload: Record<string, unknown>) => {
      const secret = hostSecretRef.current;
      if (!secret) throw new Error("Room not ready yet.");
      const res = await fetch("/api/rooms/action", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-room-host-secret": secret,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        state?: PublicSnapshot;
        sound?: SoundCue;
        chatEvents?: ChatFeedItem[];
        result?: string;
        promptText?: string;
        queuePosition?: number;
      };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      if (data.state) {
        applySnapshot(data.state, data.sound, data.chatEvents);
      }
      return data;
    },
    [applySnapshot],
  );

  // Initialize or restore streamer room
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      let storedSecret = "";
      try {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const fromHash = (hashParams.get("secret") || "").trim();
        if (fromHash.length >= 24) {
          storedSecret = fromHash;
        } else {
          const raw = window.localStorage.getItem(ROOM_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as { hostSecret?: string };
            if (parsed.hostSecret) storedSecret = parsed.hostSecret;
          }
        }
      } catch {
        // Ignore storage errors
      }

      if (storedSecret) {
        const res = await fetch("/api/rooms/state", {
          headers: { "x-room-host-secret": storedSecret },
        });
        if (res.ok) {
          const data = (await res.json()) as { state: PublicSnapshot };
          if (!cancelled) {
            setHostSecret(storedSecret);
            window.localStorage.setItem(
              ROOM_STORAGE_KEY,
              JSON.stringify({ hostSecret: storedSecret, publicId: data.state.publicId }),
            );
            applySnapshot(data.state);
          }
          return;
        }
      }

      // Create brand new room in Supabase
      const createRes = await fetch("/api/rooms", { method: "POST" });
      if (!createRes.ok) {
        const err = (await createRes.json().catch(() => ({}))) as { error?: string };
        if (!cancelled) setErrorBanner(err.error || "Could not initialize online room.");
        return;
      }
      const created = (await createRes.json()) as {
        hostSecret: string;
        publicId: string;
        snapshot: PublicSnapshot;
      };
      if (!cancelled) {
        setHostSecret(created.hostSecret);
        window.localStorage.setItem(
          ROOM_STORAGE_KEY,
          JSON.stringify({ hostSecret: created.hostSecret, publicId: created.publicId }),
        );
        applySnapshot(created.snapshot);
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [applySnapshot]);

  // Subscribe to Supabase Realtime Broadcast channel for instant sync across Dashboard / Mobile / Overlay
  const publicId = state?.publicId ?? "";
  useEffect(() => {
    if (!publicId) return;
    const sb = getBrowserSupabase();
    if (!sb) return;

    const channel = sb
      .channel(`room:${publicId}`)
      .on("broadcast", { event: "room_update" }, ({ payload }) => {
        const p = payload as { snapshot?: PublicSnapshot; sound?: SoundCue; chatEvents?: ChatFeedItem[] };
        if (p?.snapshot) {
          applySnapshot(p.snapshot, p.sound, p.chatEvents);
        }
      })
      .subscribe((status) => {
        setRtSynced(status === "SUBSCRIBED");
      });

    rtChannelRef.current = channel;
    return () => {
      rtChannelRef.current = null;
      void sb.removeChannel(channel);
    };
  }, [publicId, applySnapshot]);

  // Timer UI tick + automatic check-in expiry trigger
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
      const cur = stateRef.current;
      if (
        cur?.active?.status === "waiting_here" &&
        cur.active.timerEndsAt &&
        Date.now() + serverOffsetMs >= cur.active.timerEndsAt &&
        expireFiredForIdRef.current !== `${cur.active.id}:${cur.active.timerEndsAt}`
      ) {
        expireFiredForIdRef.current = `${cur.active.id}:${cur.active.timerEndsAt}`;
        void callAction({ type: "expire_check" }).catch(() => {});
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [callAction, serverOffsetMs]);

  // Auto-scroll chat feed
  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [chat]);

  // Cleanup EulerStream WS on unmount
  useEffect(() => {
    return () => {
      if (eulerWsRef.current) {
        eulerWsRef.current.close();
        eulerWsRef.current = null;
      }
    };
  }, []);

  const disconnectTikTok = useCallback(async () => {
    if (eulerWsRef.current) {
      eulerWsRef.current.close();
      eulerWsRef.current = null;
    }
    const uname = stateRef.current?.tiktok?.username || usernameInput.trim().replace(/^@+/, "");
    await callAction({
      type: "tiktok_status",
      status: { state: "disconnected", username: uname } as TikTokStatus,
    }).catch(() => {});
  }, [callAction, usernameInput]);

  const connectTikTok = useCallback(
    async (rawUsername: string) => {
      const clean = rawUsername.trim().replace(/^@+/, "").toLowerCase();
      if (!clean) {
        setErrorBanner("Enter your TikTok @username first.");
        return;
      }
      setErrorBanner("");
      if (eulerWsRef.current) {
        eulerWsRef.current.close();
        eulerWsRef.current = null;
      }

      await callAction({
        type: "tiktok_status",
        status: { state: "connecting", username: clean } as TikTokStatus,
      }).catch(() => {});

      try {
        const tokenRes = await fetch("/api/tiktok/ws-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-host-secret": hostSecretRef.current,
          },
          body: JSON.stringify({ username: clean }),
        });
        const tokenData = (await tokenRes.json().catch(() => ({}))) as {
          wsUrl?: string;
          error?: string;
        };
        if (!tokenRes.ok || !tokenData.wsUrl) {
          throw new Error(tokenData.error || "Could not create TikTok LIVE session token.");
        }

        const ws = new WebSocket(tokenData.wsUrl);
        eulerWsRef.current = ws;

        ws.onopen = () => {
          void callAction({
            type: "tiktok_status",
            status: { state: "connected", username: clean } as TikTokStatus,
          }).catch(() => {});
          showToast(`Connected to @${clean} TikTok LIVE!`);
        };

        ws.onmessage = (evt) => {
          if (typeof evt.data !== "string") return;
          const parsed = parseEulerWsFrame(evt.data);
          for (const item of parsed) {
            if (item.kind === "chat") {
              const s = stateRef.current?.settings;
              const lower = item.text.trim().toLowerCase();
              const isCommand =
                (s && lower.startsWith(s.playCommand.toLowerCase())) ||
                (s && lower.startsWith(s.hereCommand.toLowerCase())) ||
                /\d{7,18}/.test(item.text);

              if (isCommand) {
                void callAction({
                  type: "chat",
                  sender: item.sender,
                  comment: item.text,
                  simulated: false,
                }).catch(() => {});
              } else {
                const chatEvt: ChatFeedItem = {
                  id: crypto.randomUUID(),
                  timestamp: Date.now(),
                  kind: "chat",
                  user: item.sender,
                  text: item.text,
                };
                appendChatEvents([chatEvt]);
                void rtChannelRef.current?.send({
                  type: "broadcast",
                  event: "chat_only",
                  payload: { chatEvents: [chatEvt] },
                });
              }
            } else if (item.kind === "gift") {
              void callAction({
                type: "gift",
                gift: item.gift,
                simulated: false,
              }).catch(() => {});
            } else if (item.kind === "viewers") {
              void callAction({
                type: "tiktok_status",
                status: {
                  state: "connected",
                  username: clean,
                  viewerCount: item.viewerCount,
                } as TikTokStatus,
              }).catch(() => {});
            } else if (item.kind === "stream_end") {
              ws.close();
              void callAction({
                type: "tiktok_status",
                status: {
                  state: "disconnected",
                  username: clean,
                  error: "TikTok LIVE stream ended.",
                } as TikTokStatus,
              }).catch(() => {});
            }
          }
        };

        ws.onerror = () => {
          setErrorBanner(`Could not connect to @${clean}. Make sure they are currently LIVE on TikTok.`);
        };

        ws.onclose = () => {
          if (eulerWsRef.current === ws) {
            eulerWsRef.current = null;
            if (stateRef.current?.tiktok?.state === "connected" || stateRef.current?.tiktok?.state === "connecting") {
              void callAction({
                type: "tiktok_status",
                status: { state: "disconnected", username: clean } as TikTokStatus,
              }).catch(() => {});
            }
          }
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to connect to TikTok LIVE.";
        setErrorBanner(msg);
        await callAction({
          type: "tiktok_status",
          status: { state: "error", username: clean, error: msg } as TikTokStatus,
        }).catch(() => {});
      }
    },
    [appendChatEvents, callAction, showToast],
  );

  // Match Roblox Game paginated search
  const runMatchSearch = useCallback(
    async (q: string, page = 0, existingSession = "") => {
      const cleaned = q.trim();
      if (!cleaned) return;
      setMatchLoading(true);
      setMatchPage(page);
      try {
        const params = new URLSearchParams({ q: cleaned, page: String(page), pageSize: "8" });
        if (existingSession) params.set("sessionId", existingSession);
        const data = (await fetch(`/api/roblox/search?${params.toString()}`).then((r) => r.json())) as {
          candidates?: RobloxGameMatch[];
          hasNext?: boolean;
          hasPrev?: boolean;
          sessionId?: string;
        };
        setMatchResults(data.candidates ?? []);
        setMatchHasNext(Boolean(data.hasNext));
        setMatchHasPrev(Boolean(data.hasPrev));
        if (data.sessionId) setMatchSessionId(data.sessionId);
      } catch {
        setMatchResults([]);
      } finally {
        setMatchLoading(false);
      }
    },
    [],
  );

  const openMatchModal = (item: QueueItem) => {
    setMatchItem(item);
    setMatchQuery(item.rawQuery);
    setMatchResults(item.candidates ?? []);
    setMatchPage(0);
    setMatchSessionId("");
    void runMatchSearch(item.rawQuery, 0, "");
  };

  const overlayUrlTransparent =
    typeof window !== "undefined" && state?.publicId
      ? `${window.location.origin}/overlay/${state.publicId}?bg=transparent`
      : "";
  const overlayUrlDark =
    typeof window !== "undefined" && state?.publicId
      ? `${window.location.origin}/overlay/${state.publicId}?bg=dark`
      : "";
  const mobileUrl =
    typeof window !== "undefined" && hostSecret
      ? `${window.location.origin}/mobile#secret=${encodeURIComponent(hostSecret)}`
      : "";

  const openMobileQrModal = async () => {
    setMobileModalOpen(true);
    if (!mobileUrl) return;
    try {
      const data = (await fetch(`/api/qr?url=${encodeURIComponent(mobileUrl)}`).then((r) => r.json())) as {
        qrDataUrl?: string;
      };
      if (data.qrDataUrl) setMobileQrUrl(data.qrDataUrl);
    } catch {
      // ignore
    }
  };

  const handleAskUrl = async (item: QueueItem) => {
    try {
      const res = await callAction({ type: "ask_url", id: item.id });
      const text =
        res.promptText ||
        `@${item.submitter.uniqueId} please paste your Roblox URL or Place/Experience ID in chat!`;
      const copied = await copyTextToClipboard(text);
      showToast(
        copied
          ? `Asked @${item.submitter.uniqueId} for URL (shown on overlay & copied!)`
          : `Asked @${item.submitter.uniqueId} for URL (shown on overlay)`,
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to request URL.");
    }
  };

  const sendSimChat = async (customText?: string) => {
    const comment = (customText ?? simMsg).trim();
    const uname = simUser.trim().replace(/^@+/, "") || "tester1";
    if (!comment) return;
    try {
      await callAction({
        type: "chat",
        sender: { userId: `sim:${uname}`, uniqueId: uname, nickname: uname },
        comment,
        simulated: true,
      });
      if (customText === undefined) setSimMsg("");
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Simulation failed.");
    }
  };

  const sendSimGift = async (giftName: string, unitDiamonds: number) => {
    const uname = simUser.trim().replace(/^@+/, "") || "tester1";
    try {
      const res = await callAction({
        type: "gift",
        gift: {
          sender: { userId: `sim:${uname}`, uniqueId: uname, nickname: uname },
          giftName,
          giftCount: 1,
          unitDiamonds,
          totalDiamonds: unitDiamonds,
        },
        simulated: true,
      });
      if (res.result === "bumped" && res.queuePosition) {
        showToast(`🎁 Bumped @${uname} to #${res.queuePosition}!`);
      } else if (res.result === "disabled") {
        showToast("Gift received (enable Gift Bumps to sort queue)");
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Gift simulation failed.");
    }
  };

  if (!state) {
    return (
      <div className="oa-page" style={{ display: "grid", placeItems: "center" }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <Image src="/brand-icon.svg" alt="" width={48} height={48} />
          <h2 style={{ marginTop: 12 }}>Loading your queue…</h2>
          {errorBanner ? <p style={{ color: "#ffb8c5" }}>{errorBanner}</p> : null}
        </div>
      </div>
    );
  }

  const active = state.active;
  const nextItem = state.queue[0] ?? null;
  const remainingSec =
    active?.status === "waiting_here" && active.timerEndsAt
      ? Math.max(0, Math.ceil((active.timerEndsAt - (nowTick + serverOffsetMs)) / 1000))
      : 0;

  return (
    <div className="oa-page">
      <div className="oa-shell">
        <header className="oa-topbar">
          <Link href="/stream" className="oa-brand">
            <Image src="/brand-icon.svg" alt="" width={36} height={36} />
            <div className="oa-brand-copy">
              <strong>TikTok Stream Queue</strong>
              <span>Online web app</span>
            </div>
          </Link>

          <form
            className="oa-connect-bar"
            onSubmit={(e) => {
              e.preventDefault();
              if (state.tiktok.state === "connected") {
                void disconnectTikTok();
              } else {
                void connectTikTok(usernameInput);
              }
            }}
          >
            <div className="oa-handle-wrap">
              <span className="oa-at">@</span>
              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="tiktok_username"
                spellCheck={false}
                aria-label="TikTok username"
              />
            </div>
            <button
              type="submit"
              className={`oa-btn ${state.tiktok.state === "connected" ? "oa-btn-danger" : "oa-btn-primary"}`}
              disabled={state.tiktok.state === "connecting"}
            >
              {state.tiktok.state === "connected"
                ? "Disconnect"
                : state.tiktok.state === "connecting"
                  ? "Connecting…"
                  : "Connect"}
            </button>
            <div className={`oa-status-pill oa-status-${state.tiktok.state}`}>
              <span className="oa-status-dot" />
              <span>
                {state.tiktok.state === "connected"
                  ? `LIVE @${state.tiktok.username}${
                      typeof state.tiktok.viewerCount === "number" ? ` · ${state.tiktok.viewerCount}` : ""
                    }`
                  : state.tiktok.state === "connecting"
                    ? `Connecting @${state.tiktok.username}…`
                    : "Offline"}
              </span>
            </div>
          </form>

          <div className="oa-top-actions">
            <button
              type="button"
              className="oa-btn oa-btn-sm"
              onClick={() => window.open(overlayUrlDark, "rp-overlay", "width=520,height=680,resizable=yes")}
            >
              Pop-Out Window
            </button>
            <button
              type="button"
              className="oa-btn oa-btn-sm"
              onClick={async () => {
                await copyTextToClipboard(overlayUrlTransparent);
                showToast("Copied OBS Browser Source URL!");
              }}
            >
              Copy OBS URL
            </button>
            <button type="button" className="oa-btn oa-btn-sm" onClick={() => void openMobileQrModal()}>
              Open on Mobile
            </button>
            <button
              type="button"
              className="oa-btn oa-btn-icon"
              title="Setup Guide"
              aria-label="Setup Guide"
              onClick={() => {
                setWizUsername(state.settings.tiktokUsername || usernameInput);
                setWizAutoRotate(state.settings.autoAdvanceOnTimeout);
                setWizGiftBump(state.settings.giftBumpEnabled);
                setWizPlayCmd(state.settings.playCommand);
                setWizHereCmd(state.settings.hereCommand);
                setWizShowObs(false);
                setWizStep(1);
                setWizardOpen(true);
              }}
            >
              ?
            </button>
            <button
              type="button"
              className="oa-btn oa-btn-icon"
              title="Settings"
              aria-label="Settings"
              onClick={() => {
                setSettingsDraft({ ...state.settings });
                setSettingsOpen(true);
              }}
            >
              ⚙
            </button>
          </div>
        </header>

        {errorBanner ? (
          <div className="oa-error-banner" role="alert">
            <span>{errorBanner}</span>
            <button type="button" className="oa-btn oa-btn-ghost oa-btn-sm" onClick={() => setErrorBanner("")}>
              ✕
            </button>
          </div>
        ) : null}

        <div className="oa-layout">
          <div className="oa-main-col">
            {/* HERO CARD */}
            <section className={`oa-hero ${active ? `oa-hero-${active.status}` : ""}`}>
              {!active ? (
                <div className="oa-hero-idle">
                  <div>
                    <h2>
                      {state.settings.queuePaused
                        ? "Queue is paused for new entries"
                        : state.queue.length > 0
                          ? "Ready for the next game!"
                          : "Waiting for game submissions"}
                    </h2>
                    <p>
                      {state.queue.length > 0
                        ? `Click any game below to start the ${state.settings.confirmSeconds}-second ${state.settings.hereCommand} check-in.`
                        : `Viewers type "${state.settings.playCommand} <game or Roblox URL>" in TikTok LIVE chat.`}
                    </p>
                  </div>
                  {nextItem ? (
                    <button
                      type="button"
                      className="oa-btn oa-btn-primary oa-btn-lg"
                      onClick={() => void callAction({ type: "activate", id: nextItem.id }).catch((e) => setErrorBanner(e.message))}
                    >
                      Start &quot;{nextItem.displayTitle}&quot; →
                    </button>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="oa-hero-top">
                    <div className="oa-hero-icon">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={active.robloxGame?.iconUrl || "/brand-icon.svg"} alt="" />
                    </div>
                    <div className="oa-hero-main">
                      <div className="oa-badges">
                        <span
                          className={`oa-pill ${
                            active.status === "waiting_here"
                              ? "oa-pill-wait"
                              : active.status === "playing"
                                ? "oa-pill-play"
                                : "oa-pill-out"
                          }`}
                        >
                          {active.status === "waiting_here"
                            ? `Waiting for ${state.settings.hereCommand}`
                            : active.status === "playing"
                              ? "Now Playing ✓"
                              : "Timed Out"}
                        </span>
                        {active.status === "playing" && active.confirmedAt ? (
                          <span className="oa-pill oa-pill-play">
                            ⏱ {formatElapsed(active.confirmedAt, serverOffsetMs)}
                          </span>
                        ) : null}
                        {(active.giftDiamonds || 0) > 0 ? (
                          <span className="oa-pill oa-pill-gift">
                            🎁 {Number(active.giftDiamonds).toLocaleString()} 💎
                            {active.lastGiftName ? ` · ${active.lastGiftName}` : ""}
                          </span>
                        ) : null}
                        {active.lookupStatus === "unmatched" ? (
                          <span className="oa-pill oa-pill-muted">
                            {active.urlRequestedAt
                              ? "Asked viewer for URL ✓"
                              : "No exact Roblox match — click Match Game"}
                          </span>
                        ) : null}
                      </div>
                      <h2 className="oa-hero-title">{active.displayTitle}</h2>
                      <div className="oa-hero-sub">Requested by @{active.submitter.uniqueId}</div>
                    </div>
                    {active.status === "waiting_here" ? (
                      <div className="oa-timer-box">
                        <div className="oa-timer-num">{remainingSec}</div>
                        <div className="oa-timer-lbl">sec</div>
                      </div>
                    ) : null}
                  </div>

                  <div className="oa-hero-actions">
                    <button
                      type="button"
                      className={`oa-btn oa-btn-lg ${active.status === "playing" ? "oa-btn-success" : "oa-btn-primary"}`}
                      onClick={() => void callAction({ type: "next" }).catch((e) => setErrorBanner(e.message))}
                    >
                      {nextItem ? "Next Game →" : "Finish & Clear"}
                    </button>
                    {active.status !== "playing" ? (
                      <>
                        <button
                          type="button"
                          className="oa-btn"
                          onClick={() => void callAction({ type: "confirm" }).catch((e) => setErrorBanner(e.message))}
                        >
                          {active.status === "timed_out" ? "Confirm Anyway" : "Confirm Manually"}
                        </button>
                        <button
                          type="button"
                          className="oa-btn"
                          onClick={() => void callAction({ type: "retry" }).catch((e) => setErrorBanner(e.message))}
                        >
                          Retry {state.settings.confirmSeconds}s
                        </button>
                        <button
                          type="button"
                          className="oa-btn oa-btn-ghost"
                          onClick={() =>
                            void callAction({ type: "move_to_back", advance: true }).catch((e) =>
                              setErrorBanner(e.message),
                            )
                          }
                        >
                          Move to Back
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="oa-btn oa-btn-ghost"
                        onClick={() => void callAction({ type: "finish" }).catch((e) => setErrorBanner(e.message))}
                      >
                        Finish Game
                      </button>
                    )}
                    <button type="button" className="oa-btn oa-btn-ghost" onClick={() => openMatchModal(active)}>
                      {active.robloxGame ? "Change Match" : "Match Game"}
                    </button>
                    {active.lookupStatus === "unmatched" || active.lookupStatus === "error" ? (
                      <button type="button" className="oa-btn" onClick={() => void handleAskUrl(active)}>
                        {active.urlRequestedAt ? "Ask for URL Again" : "Ask for URL"}
                      </button>
                    ) : null}
                    {active.robloxGame?.rootPlaceId ? (
                      <a
                        href={`roblox://placeId=${active.robloxGame.rootPlaceId}`}
                        className="oa-btn"
                      >
                        Launch in Roblox ▶
                      </a>
                    ) : null}
                    {active.robloxGame?.url ? (
                      <a
                        href={active.robloxGame.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="oa-btn oa-btn-ghost"
                      >
                        Roblox Page ↗
                      </a>
                    ) : null}
                  </div>
                </>
              )}
            </section>

            {/* QUEUE & HISTORY PANEL */}
            <section className="oa-panel oa-queue-panel">
              <div className="oa-panel-head">
                <div className="oa-tabs">
                  <button
                    type="button"
                    className={`oa-tab ${activeTab === "queue" ? "active" : ""}`}
                    onClick={() => setActiveTab("queue")}
                  >
                    Queue <span className="oa-count">{state.queue.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`oa-tab ${activeTab === "history" ? "active" : ""}`}
                    onClick={() => setActiveTab("history")}
                  >
                    History <span className="oa-count">{state.history.length}</span>
                  </button>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className={`oa-btn oa-btn-sm ${state.settings.queuePaused ? "oa-btn-warn" : ""}`}
                    onClick={() =>
                      void callAction({ type: "pause", paused: !state.settings.queuePaused }).catch((e) =>
                        setErrorBanner(e.message),
                      )
                    }
                  >
                    {state.settings.queuePaused ? "Resume Entries" : "Pause New Entries"}
                  </button>
                  <button type="button" className="oa-btn oa-btn-sm" onClick={() => setAddGameOpen(true)}>
                    + Add Game
                  </button>
                  <button
                    type="button"
                    className="oa-btn oa-btn-ghost oa-btn-sm"
                    onClick={() => {
                      if (window.confirm(`Clear all ${activeTab === "queue" ? "queued games" : "history"}?`)) {
                        void callAction({ type: "clear", scope: activeTab }).catch((e) => setErrorBanner(e.message));
                      }
                    }}
                  >
                    Clear {activeTab === "queue" ? "Queue" : "History"}
                  </button>
                </div>
              </div>

              {state.settings.queuePaused ? (
                <div
                  style={{
                    padding: "8px 14px",
                    background: "rgba(255, 157, 61, 0.12)",
                    borderBottom: "1px solid rgba(255, 157, 61, 0.35)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ fontSize: 12, color: "#ffe9d2", fontWeight: 700 }}>
                    QUEUE PAUSED — New {state.settings.playCommand} entries blocked ({state.settings.hereCommand} still works)
                  </span>
                  <form
                    style={{ display: "flex", gap: 6 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void callAction({ type: "pause", paused: true, note: pauseNoteInput })
                        .then(() => showToast("Updated pause note"))
                        .catch((err) => setErrorBanner(err.message));
                    }}
                  >
                    <input
                      type="text"
                      value={pauseNoteInput}
                      onChange={(e) => setPauseNoteInput(e.target.value)}
                      placeholder='Overlay note (e.g. "Last 3 games!")'
                      style={{
                        padding: "5px 9px",
                        borderRadius: 7,
                        border: "1px solid rgba(255, 157, 61, 0.45)",
                        background: "#17134a",
                        color: "#fff",
                        fontSize: 12,
                      }}
                    />
                    <button type="submit" className="oa-btn oa-btn-sm">
                      Set Note
                    </button>
                  </form>
                </div>
              ) : null}

              <div className="oa-scroll">
                {activeTab === "queue" ? (
                  state.queue.length === 0 ? (
                    <div className="oa-empty">
                      Queue is empty. Viewers type <code>{state.settings.playCommand} &lt;game&gt;</code> in TikTok LIVE chat.
                    </div>
                  ) : (
                    state.queue.map((item, idx) => (
                      <div
                        key={item.id}
                        className={`oa-q-card ${(item.giftDiamonds || 0) > 0 ? "has-gift" : ""}`}
                        onClick={() => void callAction({ type: "activate", id: item.id }).catch((e) => setErrorBanner(e.message))}
                      >
                        <div className="oa-pos">#{idx + 1}</div>
                        <div className="oa-item-icon">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={item.robloxGame?.iconUrl || "/brand-icon.svg"} alt="" />
                        </div>
                        <div className="oa-item-info">
                          <div className="oa-item-title-row">
                            <span className="oa-item-title">{item.displayTitle}</span>
                            {item.featured ? <span className="oa-pill oa-pill-muted">Creator Pick</span> : null}
                            {(item.giftDiamonds || 0) > 0 ? (
                              <span className="oa-pill oa-pill-gift">
                                🎁 {Number(item.giftDiamonds).toLocaleString()} 💎
                                {item.lastGiftName ? ` · ${item.lastGiftName}` : ""}
                              </span>
                            ) : null}
                            {item.lookupStatus === "unmatched" ? (
                              <span className="oa-pill oa-pill-muted">Unmatched</span>
                            ) : null}
                          </div>
                          <div className="oa-item-meta">
                            @{item.submitter.uniqueId} · {formatRelative(item.addedAt, serverOffsetMs)}
                          </div>
                        </div>
                        <div className="oa-controls" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="oa-btn oa-btn-violet oa-btn-sm"
                            onClick={() => void callAction({ type: "activate", id: item.id }).catch((e) => setErrorBanner(e.message))}
                          >
                            {item.autoConfirmHere ? "Play Now" : `Start ${state.settings.confirmSeconds}s`}
                          </button>
                          <button
                            type="button"
                            className="oa-btn oa-btn-sm"
                            title="Match Roblox game"
                            onClick={() => openMatchModal(item)}
                          >
                            🔍
                          </button>
                          <button
                            type="button"
                            className="oa-btn oa-btn-sm"
                            disabled={idx === 0}
                            onClick={() => void callAction({ type: "move_queued", id: item.id, direction: "up" })}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="oa-btn oa-btn-sm"
                            disabled={idx === state.queue.length - 1}
                            onClick={() => void callAction({ type: "move_queued", id: item.id, direction: "down" })}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="oa-btn oa-btn-danger oa-btn-sm"
                            onClick={() => void callAction({ type: "remove_queued", id: item.id })}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))
                  )
                ) : state.history.length === 0 ? (
                  <div className="oa-empty">No finished games yet.</div>
                ) : (
                  state.history.map((item) => (
                    <div key={item.id} className="oa-q-card">
                      <div className="oa-item-icon">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.robloxGame?.iconUrl || "/brand-icon.svg"} alt="" />
                      </div>
                      <div className="oa-item-info">
                        <div className="oa-item-title-row">
                          <span className="oa-item-title">{item.displayTitle}</span>
                          <span className={`oa-pill ${item.status === "completed" ? "oa-pill-play" : "oa-pill-out"}`}>
                            {item.status === "completed" ? "Completed ✓" : "Skipped"}
                          </span>
                        </div>
                        <div className="oa-item-meta">
                          @{item.submitter.uniqueId} · {formatRelative(item.finishedAt || item.addedAt, serverOffsetMs)}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="oa-btn oa-btn-sm"
                        onClick={() =>
                          void callAction({ type: "requeue_history", id: item.id }).catch((e) =>
                            setErrorBanner(e.message),
                          )
                        }
                      >
                        Re-queue
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* GIFT BUMPS PANEL */}
            <section className="oa-panel oa-gift-panel">
              <div className="oa-panel-head">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <h2>Gift Bumps</h2>
                  <span className="oa-count">{state.gifts.length}</span>
                  <span className={`oa-pill ${state.settings.giftBumpEnabled ? "oa-pill-gift" : "oa-pill-muted"}`}>
                    {state.settings.giftBumpEnabled ? "On" : "Off"}
                  </span>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="oa-btn oa-btn-sm"
                    onClick={() =>
                      void callAction({
                        type: "settings",
                        patch: { giftBumpEnabled: !state.settings.giftBumpEnabled },
                      })
                    }
                  >
                    {state.settings.giftBumpEnabled ? "Disable Gift Bumps" : "Enable Gift Bumps"}
                  </button>
                  {state.gifts.length > 0 ? (
                    <button
                      type="button"
                      className="oa-btn oa-btn-ghost oa-btn-sm"
                      onClick={() => void callAction({ type: "clear_gifts" })}
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="oa-scroll">
                {state.gifts.length === 0 ? (
                  <div style={{ fontSize: 12, color: "#bdb8ee", padding: "2px 4px" }}>
                    {state.settings.giftBumpEnabled
                      ? "Gift bumping is active — gifters, gift weight, and the game they want tested appear here."
                      : "Gift bumping is off. Enable it to sort queued games by TikTok gift weight."}
                  </div>
                ) : (
                  state.gifts.map((rec) => (
                    <div key={rec.id} className="oa-gift-row">
                      <div className="oa-gift-main">
                        <strong style={{ color: "#ffe9d2" }}>@{rec.sender.uniqueId}</strong>
                        <span className="oa-pill oa-pill-gift">
                          🎁 {rec.giftCount > 1 ? `${rec.giftCount}× ` : ""}
                          {rec.giftName} ({rec.totalDiamonds.toLocaleString()} 💎)
                        </span>
                        <span style={{ color: "#9d97da" }}>→</span>
                        <strong style={{ color: "#cfc8ff" }}>
                          {rec.gameTitle || `Waiting for ${state.settings.playCommand}…`}
                        </strong>
                      </div>
                      <span style={{ fontSize: 11, color: "#86efac", fontWeight: 700 }}>
                        {rec.queuePosition ? `Queue #${rec.queuePosition}` : rec.applied ? "Active" : "Pending"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* LIVE CHAT SIDEBAR */}
          <aside className="oa-sidebar">
            <section className="oa-panel oa-chat-panel">
              <div className="oa-panel-head">
                <div>
                  <h2>Live Chat Feed</h2>
                  <div style={{ fontSize: 11, color: "#9d97da" }}>
                    {state.settings.playCommand} &lt;game&gt; · {state.settings.hereCommand}
                  </div>
                </div>
                <span className={`oa-pill ${rtSynced ? "oa-pill-play" : "oa-pill-wait"}`}>
                  {rtSynced ? "Synced" : "Connecting"}
                </span>
              </div>

              <div ref={chatBoxRef} className="oa-scroll">
                {chat.length === 0 ? (
                  <div className="oa-empty">
                    Connect your TikTok @username above or open the Test Chat Simulator below to test commands &amp; gifts.
                  </div>
                ) : (
                  chat.map((c) => (
                    <div key={c.id} className={`oa-chat-entry kind-${c.kind}`}>
                      {c.user ? <strong>@{c.user.uniqueId}: </strong> : null}
                      <span>{c.text}</span>
                      {c.note ? (
                        <div style={{ fontSize: 11, color: "#bdb8ee", marginTop: 2 }}>{c.note}</div>
                      ) : null}
                    </div>
                  ))
                )}
              </div>

              <div className="oa-sim-box">
                <button
                  type="button"
                  style={{
                    background: "none",
                    border: "none",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                    padding: 0,
                  }}
                  onClick={() => setSimOpen((v) => !v)}
                >
                  Test Chat Simulator {simOpen ? "▾" : "▸"}
                </button>
                {simOpen ? (
                  <>
                    <div className="oa-sim-row">
                      <input value={simUser} onChange={(e) => setSimUser(e.target.value)} placeholder="tester1" />
                      <input
                        value={simMsg}
                        onChange={(e) => setSimMsg(e.target.value)}
                        placeholder="!play Brookhaven"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void sendSimChat();
                          }
                        }}
                      />
                      <button type="button" className="oa-btn oa-btn-primary oa-btn-sm" onClick={() => void sendSimChat()}>
                        Send
                      </button>
                    </div>
                    <div className="oa-sim-chips">
                      <button type="button" className="oa-chip" onClick={() => void sendSimChat("!play Brookhaven")}>
                        !play Brookhaven
                      </button>
                      <button type="button" className="oa-chip" onClick={() => void sendSimChat("!play Doors")}>
                        !play Doors
                      </button>
                      <button type="button" className="oa-chip oa-chip-here" onClick={() => void sendSimChat("!here")}>
                        !here
                      </button>
                      <button type="button" className="oa-chip oa-chip-gift" onClick={() => void sendSimGift("Rose", 1)}>
                        🎁 Rose (1💎)
                      </button>
                      <button type="button" className="oa-chip oa-chip-gift" onClick={() => void sendSimGift("Doughnut", 30)}>
                        🎁 Doughnut (30💎)
                      </button>
                      <button type="button" className="oa-chip oa-chip-gift" onClick={() => void sendSimGift("Galaxy", 1000)}>
                        🎁 Galaxy (1000💎)
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </section>
          </aside>
        </div>
      </div>

      {/* ADD GAME MODAL */}
      {addGameOpen ? (
        <div className="oa-modal-backdrop" onClick={() => setAddGameOpen(false)}>
          <div className="oa-modal oa-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="oa-modal-head">
              <h3>Add Game to Queue</h3>
              <button type="button" className="oa-btn oa-btn-ghost oa-btn-sm" onClick={() => setAddGameOpen(false)}>
                ✕
              </button>
            </div>
            <form
              className="oa-modal-body"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await callAction({ type: "add_game", query: addQuery, username: addUser });
                  setAddQuery("");
                  setAddGameOpen(false);
                  showToast("Added to queue!");
                } catch (err) {
                  setErrorBanner(err instanceof Error ? err.message : "Failed to add game.");
                }
              }}
            >
              <label className="oa-field">
                <span>Game name, Place/Experience ID, or Roblox URL</span>
                <input value={addQuery} onChange={(e) => setAddQuery(e.target.value)} required autoFocus />
              </label>
              <label className="oa-field">
                <span>Submitted by (@username)</span>
                <input value={addUser} onChange={(e) => setAddUser(e.target.value)} />
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="oa-btn oa-btn-ghost" onClick={() => setAddGameOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="oa-btn oa-btn-primary">
                  Add to Queue
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* MATCH ROBLOX GAME MODAL (WITH PREVIOUS / NEXT PAGINATION) */}
      {matchItem ? (
        <div className="oa-modal-backdrop" onClick={() => setMatchItem(null)}>
          <div className="oa-modal" onClick={(e) => e.stopPropagation()}>
            <div className="oa-modal-head">
              <div>
                <h3>Match Roblox Game</h3>
                <div style={{ fontSize: 12, color: "#bdb8ee" }}>
                  Viewer typed &quot;{matchItem.rawQuery}&quot; (@{matchItem.submitter.uniqueId})
                </div>
              </div>
              <button type="button" className="oa-btn oa-btn-ghost oa-btn-sm" onClick={() => setMatchItem(null)}>
                ✕
              </button>
            </div>
            <div className="oa-modal-body">
              <form
                style={{ display: "flex", gap: 8 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  setMatchSessionId("");
                  void runMatchSearch(matchQuery, 0, "");
                }}
              >
                <input
                  value={matchQuery}
                  onChange={(e) => setMatchQuery(e.target.value)}
                  placeholder='Search "Game - Creator", game name, Place/Experience ID, or URL...'
                  style={{
                    flex: 1,
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1px solid rgba(200, 195, 255, 0.16)",
                    background: "#17134a",
                    color: "#fff",
                  }}
                />
                <button type="submit" className="oa-btn oa-btn-primary">
                  Search
                </button>
                <button
                  type="button"
                  className="oa-btn oa-btn-ghost"
                  onClick={async () => {
                    await callAction({ type: "match", id: matchItem.id, game: null });
                    setMatchItem(null);
                  }}
                >
                  Keep Custom
                </button>
              </form>

              {matchLoading ? (
                <div className="oa-empty">Searching Roblox (Page {matchPage + 1})…</div>
              ) : matchResults.length === 0 ? (
                <div className="oa-empty">
                  No Roblox games found. Try &quot;Game Name - Creator&quot; or paste a Place/Experience ID.
                </div>
              ) : (
                <div className="oa-match-grid">
                  {matchResults.map((g) => (
                    <button
                      key={g.universeId}
                      type="button"
                      className="oa-match-btn"
                      onClick={async () => {
                        await callAction({ type: "match", id: matchItem.id, game: g });
                        setMatchItem(null);
                        showToast(`Matched to "${g.name}"`);
                      }}
                    >
                      <div className="oa-item-icon">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={g.iconUrl || "/brand-icon.svg"} alt="" />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {g.name}
                        </div>
                        <div style={{ fontSize: 11, color: "#bdb8ee" }}>
                          {g.creatorName ? `by ${g.creatorName} · ` : ""}Place {g.rootPlaceId}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {matchHasPrev || matchHasNext || matchPage > 0 ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 8, borderTop: "1px solid rgba(200, 195, 255, 0.08)" }}>
                  <button
                    type="button"
                    className="oa-btn oa-btn-sm"
                    disabled={matchLoading || !matchHasPrev}
                    onClick={() => void runMatchSearch(matchQuery, matchPage - 1, matchSessionId)}
                  >
                    ← Previous
                  </button>
                  <span style={{ fontSize: 12, color: "#bdb8ee" }}>
                    Page {matchPage + 1} · Results {matchPage * 8 + 1}–{matchPage * 8 + matchResults.length}
                  </span>
                  <button
                    type="button"
                    className="oa-btn oa-btn-primary oa-btn-sm"
                    disabled={matchLoading || !matchHasNext}
                    onClick={() => void runMatchSearch(matchQuery, matchPage + 1, matchSessionId)}
                  >
                    Next →
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* MOBILE COMPANION QR MODAL */}
      {mobileModalOpen ? (
        <div className="oa-modal-backdrop" onClick={() => setMobileModalOpen(false)}>
          <div className="oa-modal oa-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="oa-modal-head">
              <div>
                <h3>Open on Mobile (Any Network)</h3>
                <div style={{ fontSize: 12, color: "#bdb8ee" }}>
                  Control your queue &amp; read Live TikTok Chat on your phone — works on 5G or Wi-Fi
                </div>
              </div>
              <button type="button" className="oa-btn oa-btn-ghost oa-btn-sm" onClick={() => setMobileModalOpen(false)}>
                ✕
              </button>
            </div>
            <div className="oa-modal-body" style={{ alignItems: "center" }}>
              {mobileQrUrl ? (
                <div style={{ background: "#fff", padding: 12, borderRadius: 14 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mobileQrUrl} alt="Mobile Remote QR" width={210} height={210} style={{ display: "block" }} />
                </div>
              ) : (
                <div className="oa-empty">Generating QR code…</div>
              )}
              <div style={{ display: "flex", gap: 8, width: "100%" }}>
                <input
                  readOnly
                  value={mobileUrl}
                  style={{
                    flex: 1,
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid rgba(200, 195, 255, 0.16)",
                    background: "#17134a",
                    color: "#dcd9fb",
                    fontSize: 12,
                  }}
                />
                <button
                  type="button"
                  className="oa-btn oa-btn-primary oa-btn-sm"
                  onClick={async () => {
                    await copyTextToClipboard(mobileUrl);
                    showToast("Copied Mobile Remote link!");
                  }}
                >
                  Copy
                </button>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, width: "100%" }}>
                <a href={mobileUrl} target="_blank" rel="noopener noreferrer" className="oa-btn oa-btn-sm">
                  Preview on PC
                </a>
                <button type="button" className="oa-btn oa-btn-primary oa-btn-sm" onClick={() => setMobileModalOpen(false)}>
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* SETTINGS MODAL */}
      {settingsOpen && settingsDraft ? (
        <div className="oa-modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="oa-modal" onClick={(e) => e.stopPropagation()}>
            <div className="oa-modal-head">
              <h3>Queue Settings</h3>
              <button type="button" className="oa-btn oa-btn-ghost oa-btn-sm" onClick={() => setSettingsOpen(false)}>
                ✕
              </button>
            </div>
            <form
              className="oa-modal-body"
              onSubmit={async (e) => {
                e.preventDefault();
                await callAction({ type: "settings", patch: settingsDraft });
                setSettingsOpen(false);
                showToast("Settings saved!");
              }}
            >
              <div className="oa-grid-2">
                <label className="oa-field">
                  <span>Add Game Command</span>
                  <input
                    value={settingsDraft.playCommand}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, playCommand: e.target.value })}
                  />
                </label>
                <label className="oa-field">
                  <span>Check-In Command</span>
                  <input
                    value={settingsDraft.hereCommand}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, hereCommand: e.target.value })}
                  />
                </label>
                <label className="oa-field">
                  <span>Check-In Timer (seconds)</span>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={settingsDraft.confirmSeconds}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, confirmSeconds: Number(e.target.value) })}
                  />
                </label>
                <label className="oa-field">
                  <span>Popup Auto-Scroll Every (sec, 0 = off)</span>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={settingsDraft.autoScrollIntervalSec}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, autoScrollIntervalSec: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
              <label className="oa-toggle">
                <input
                  type="checkbox"
                  checked={settingsDraft.autoAdvanceOnTimeout}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, autoAdvanceOnTimeout: e.target.checked })}
                />
                <span>Auto-rotate to next game after check-in timeout</span>
              </label>
              <label className="oa-toggle">
                <input
                  type="checkbox"
                  checked={settingsDraft.giftBumpEnabled}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, giftBumpEnabled: e.target.checked })}
                />
                <span>Bump queued games up by TikTok gift weight (diamonds)</span>
              </label>
              <label className="oa-toggle">
                <input
                  type="checkbox"
                  checked={settingsDraft.soundEnabled}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, soundEnabled: e.target.checked })}
                />
                <span>Play sound cues</span>
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="oa-btn oa-btn-ghost" onClick={() => setSettingsOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="oa-btn oa-btn-primary">
                  Save Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* 3-STEP SETUP WIZARD */}
      {wizardOpen ? (
        <div
          className="oa-modal-backdrop"
          onClick={() => {
            setWizardOpen(false);
            void callAction({ type: "settings", patch: { onboardingCompleted: true } });
          }}
        >
          <div className="oa-modal" onClick={(e) => e.stopPropagation()}>
            <div className="oa-modal-head">
              <div>
                <h3>Welcome to TikTok Stream Queue</h3>
                <div style={{ fontSize: 12, color: "#bdb8ee" }}>
                  Step {wizStep} of 3 · No TikTok login or download required
                </div>
              </div>
              <button
                type="button"
                className="oa-btn oa-btn-ghost oa-btn-sm"
                onClick={() => {
                  setWizardOpen(false);
                  void callAction({ type: "settings", patch: { onboardingCompleted: true } });
                }}
              >
                ✕
              </button>
            </div>
            <div className="oa-modal-body">
              {wizStep === 1 ? (
                <>
                  <label className="oa-field">
                    <span>What is your TikTok @username?</span>
                    <input
                      value={wizUsername}
                      onChange={(e) => setWizUsername(e.target.value)}
                      placeholder="your_tiktok_username"
                    />
                  </label>
                  <div className="oa-field">
                    <span>Auto-rotate to the next game when check-in times out?</span>
                    <div className="oa-grid-2">
                      <label className={`oa-radio-card ${wizAutoRotate ? "active" : ""}`}>
                        <input
                          type="radio"
                          checked={wizAutoRotate}
                          onChange={() => setWizAutoRotate(true)}
                        />
                        <div>
                          <strong>Yes, auto-rotate</strong>
                          <small>Moves to the next game if viewer misses check-in.</small>
                        </div>
                      </label>
                      <label className={`oa-radio-card ${!wizAutoRotate ? "active" : ""}`}>
                        <input
                          type="radio"
                          checked={!wizAutoRotate}
                          onChange={() => setWizAutoRotate(false)}
                        />
                        <div>
                          <strong>No, wait for me</strong>
                          <small>Keeps timed-out card so you can retry or click Next.</small>
                        </div>
                      </label>
                    </div>
                  </div>
                  <div className="oa-field">
                    <span>Allow TikTok gifts to bump viewers up the queue by gift weight?</span>
                    <div className="oa-grid-2">
                      <label className={`oa-radio-card ${wizGiftBump ? "active" : ""}`}>
                        <input
                          type="radio"
                          checked={wizGiftBump}
                          onChange={() => setWizGiftBump(true)}
                        />
                        <div>
                          <strong>Yes, bump by gift weight</strong>
                          <small>Heavier TikTok gifts move games higher automatically.</small>
                        </div>
                      </label>
                      <label className={`oa-radio-card ${!wizGiftBump ? "active" : ""}`}>
                        <input
                          type="radio"
                          checked={!wizGiftBump}
                          onChange={() => setWizGiftBump(false)}
                        />
                        <div>
                          <strong>No, keep in order</strong>
                          <small>First-come, first-served (changeable in Settings).</small>
                        </div>
                      </label>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <button
                      type="button"
                      className="oa-btn oa-btn-ghost"
                      onClick={() => {
                        setWizardOpen(false);
                        void callAction({ type: "settings", patch: { onboardingCompleted: true } });
                      }}
                    >
                      Skip Setup
                    </button>
                    <button type="button" className="oa-btn oa-btn-primary" onClick={() => setWizStep(2)}>
                      Next: Viewer Commands →
                    </button>
                  </div>
                </>
              ) : wizStep === 2 ? (
                <>
                  <div className="oa-grid-2">
                    <label className="oa-field">
                      <span>Users enter their game with:</span>
                      <input value={wizPlayCmd} onChange={(e) => setWizPlayCmd(e.target.value)} />
                      <small style={{ color: "#86efac" }}>Example: {wizPlayCmd || "!play"} Brookhaven</small>
                    </label>
                    <label className="oa-field">
                      <span>Users confirm they are present with:</span>
                      <input value={wizHereCmd} onChange={(e) => setWizHereCmd(e.target.value)} />
                      <small style={{ color: "#86efac" }}>Example: {wizHereCmd || "!here"}</small>
                    </label>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <button type="button" className="oa-btn oa-btn-ghost" onClick={() => setWizStep(1)}>
                      ← Back
                    </button>
                    <button
                      type="button"
                      className="oa-btn oa-btn-primary"
                      onClick={async () => {
                        const cleanU = wizUsername.trim().replace(/^@+/, "");
                        await callAction({
                          type: "settings",
                          patch: {
                            tiktokUsername: cleanU,
                            autoAdvanceOnTimeout: wizAutoRotate,
                            giftBumpEnabled: wizGiftBump,
                            playCommand: wizPlayCmd.trim() || "!play",
                            hereCommand: wizHereCmd.trim() || "!here",
                            onboardingCompleted: true,
                          },
                        });
                        if (cleanU) setUsernameInput(cleanU);
                        setWizShowObs(false);
                        setWizStep(3);
                      }}
                    >
                      Save &amp; Continue →
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="oa-grid-2">
                    <div className="oa-radio-card" style={{ flexDirection: "column" }}>
                      <strong>Pop Out New Window</strong>
                      <small>Opens a clean overlay window for Window Capture or a second screen.</small>
                      <button
                        type="button"
                        className="oa-btn oa-btn-primary oa-btn-sm"
                        style={{ width: "100%", marginTop: 8 }}
                        onClick={() => {
                          setWizardOpen(false);
                          window.open(overlayUrlDark, "rp-overlay", "width=520,height=680,resizable=yes");
                        }}
                      >
                        Pop Out New Window
                      </button>
                    </div>
                    <div className={`oa-radio-card ${wizShowObs ? "active" : ""}`} style={{ flexDirection: "column" }}>
                      <strong>OBS / Browser Source Setup</strong>
                      <small>Use a transparent Browser Source URL directly in OBS or TikTok LIVE Studio.</small>
                      <button
                        type="button"
                        className="oa-btn oa-btn-sm"
                        style={{ width: "100%", marginTop: 8 }}
                        onClick={() => setWizShowObs((v) => !v)}
                      >
                        {wizShowObs ? "Hide OBS Setup Details" : "Get OBS Setup Details"}
                      </button>
                    </div>
                  </div>

                  {wizShowObs ? (
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        background: "rgba(150, 136, 255, 0.1)",
                        border: "1px solid rgba(150, 136, 255, 0.38)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", gap: 8 }}>
                        <input
                          readOnly
                          value={overlayUrlTransparent}
                          style={{
                            flex: 1,
                            padding: "7px 10px",
                            borderRadius: 8,
                            border: "1px solid rgba(200, 195, 255, 0.18)",
                            background: "#17134a",
                            color: "#dcd9fb",
                            fontSize: 12,
                          }}
                        />
                        <button
                          type="button"
                          className="oa-btn oa-btn-primary oa-btn-sm"
                          onClick={async () => {
                            await copyTextToClipboard(overlayUrlTransparent);
                            showToast("Copied OBS Browser Source URL!");
                          }}
                        >
                          Copy URL
                        </button>
                      </div>
                      <ol style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: "#dcd9fb", lineHeight: 1.5 }}>
                        <li>In OBS Studio or TikTok LIVE Studio, click <strong>+ Add Source → Browser</strong>.</li>
                        <li>Paste the URL above, set Width <code>520</code> × Height <code>680</code>, and click OK.</li>
                      </ol>
                    </div>
                  ) : null}

                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <button type="button" className="oa-btn oa-btn-ghost" onClick={() => setWizStep(2)}>
                      ← Back
                    </button>
                    <button type="button" className="oa-btn oa-btn-primary" onClick={() => setWizardOpen(false)}>
                      Finish &amp; Go to Dashboard
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {toast ? <div className="oa-toast">{toast}</div> : null}
    </div>
  );
}
