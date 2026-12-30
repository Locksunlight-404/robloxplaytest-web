"use client";

import Image from "next/image";
import { useState } from "react";
import { CodeSteps } from "@/components/exchange/CodeSteps";
import type { ExchangeCodeDTO } from "@/lib/exchange/types";

export function SignInModal({
  onClose,
  onSignedIn,
}: {
  onClose: () => void;
  onSignedIn: (offerPassword: boolean) => Promise<void>;
}) {
  const [usernameInput, setUsernameInput] = useState<string>("");
  const [passwordInput, setPasswordInput] = useState<string>("");
  const [modalError, setModalError] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [passwordFor, setPasswordFor] = useState<{ username: string; avatarUrl: string | null } | null>(null);
  const [signInCode, setSignInCode] = useState<{
    code: ExchangeCodeDTO;
    robloxUsername: string;
    avatarUrl: string | null;
    games: Array<{ universeId: number; name: string }>;
  } | null>(null);

  async function handleSignIn(options: { universeId?: number; password?: string; useCode?: boolean } = {}) {
    setModalError("");
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: usernameInput, ...options }),
      });
      const data = (await res.json()) as {
        needsCode?: boolean;
        needsPassword?: boolean;
        code?: ExchangeCodeDTO;
        robloxUsername?: string;
        avatarUrl?: string | null;
        games?: Array<{ universeId: number; name: string }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Could not sign in.");
      const person = {
        username: data.robloxUsername || usernameInput,
        avatarUrl: data.avatarUrl ?? null,
      };
      if (data.needsPassword) {
        setPasswordFor(person);
      } else if (data.needsCode && data.code) {
        setPasswordFor(null);
        setPasswordInput("");
        setSignInCode({
          code: data.code,
          robloxUsername: person.username,
          avatarUrl: person.avatarUrl,
          games: data.games ?? [],
        });
      } else {
        await onSignedIn(false);
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifySignIn() {
    setModalError("");
    setBusy(true);
    try {
      const res = await fetch("/api/exchange/auth/verify", { method: "POST" });
      const data = (await res.json()) as { error?: string; profile?: { hasPassword: boolean } };
      if (!res.ok) throw new Error(data.error || "Verification failed.");
      await onSignedIn(!data.profile?.hasPassword);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="ex-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to Creator Community"
    >
      <div className="ex-modal">
        <div className="ex-modal-head">
          <h2>{signInCode ? "Confirm it's you" : passwordFor ? "Welcome back" : "Sign in"}</h2>
          <button
            type="button"
            className="modal-close-inline"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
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

        {signInCode ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {signInCode.avatarUrl ? (
                <Image
                  src={signInCode.avatarUrl}
                  alt=""
                  width={38}
                  height={38}
                  unoptimized
                  style={{ borderRadius: "50%" }}
                />
              ) : null}
              <div>
                <strong>@{signInCode.robloxUsername}</strong>
                <div className="muted" style={{ fontSize: 12 }}>
                  This account is protected. Add this code to your game to sign in here.
                </div>
              </div>
            </div>

            {signInCode.games.length > 1 ? (
              <div className="ex-field">
                <label htmlFor="ex-signin-game">Game to use</label>
                <select
                  id="ex-signin-game"
                  className="ex-select"
                  value={signInCode.code.universeId}
                  disabled={busy}
                  onChange={(e) => void handleSignIn({ universeId: Number(e.target.value) })}
                >
                  {signInCode.games.map((g) => (
                    <option key={g.universeId} value={g.universeId}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <CodeSteps code={signInCode.code} />

            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setSignInCode(null);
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
                onClick={handleVerifySignIn}
                data-testid="auth-verify-complete"
              >
                {busy ? "Checking Roblox..." : "Verify & Sign In ✓"}
              </button>
            </div>
          </>
        ) : passwordFor ? (
          <form
            style={{ display: "contents" }}
            onSubmit={(e) => {
              e.preventDefault();
              if (passwordInput && !busy) void handleSignIn({ password: passwordInput });
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {passwordFor.avatarUrl ? (
                <Image
                  src={passwordFor.avatarUrl}
                  alt=""
                  width={38}
                  height={38}
                  unoptimized
                  style={{ borderRadius: "50%" }}
                />
              ) : null}
              <strong>@{passwordFor.username}</strong>
            </div>
            <input type="text" autoComplete="username" value={passwordFor.username} readOnly hidden />
            <div className="ex-field">
              <label htmlFor="ex-signin-pass">Password for this site (not your Roblox password)</label>
              <input
                id="ex-signin-pass"
                type="password"
                autoComplete="current-password"
                className="ex-input"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={!passwordInput || busy}
              data-testid="auth-password-submit"
            >
              {busy ? "Checking..." : "Sign In"}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => void handleSignIn({ useCode: true })}
              data-testid="auth-use-code"
            >
              Forgotten it? Use a game code instead
            </button>
          </form>
        ) : (
          <>
            <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
              Start with just your Roblox username. We never ask for your Roblox password. Accounts must be
              30+ days old.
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
                onKeyDown={(e) => {
                  if (e.key === "Enter" && usernameInput.trim() && !busy) void handleSignIn();
                }}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={!usernameInput.trim() || busy}
              onClick={() => void handleSignIn()}
              data-testid="auth-signin-submit"
            >
              {busy ? "Checking..." : "Continue →"}
            </button>
            <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
              Until you verify a game, your progress is saved in this browser only.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
