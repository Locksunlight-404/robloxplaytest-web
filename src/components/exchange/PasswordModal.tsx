"use client";

import { useState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/exchange/types";

export function PasswordModal({
  hasPassword,
  username,
  onClose,
  onSaved,
}: {
  hasPassword: boolean;
  username: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [current, setCurrent] = useState<string>("");
  const [next, setNext] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);

  async function save() {
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/exchange/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: next, currentPassword: current || undefined }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not save your password.");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your password.");
      setSaving(false);
    }
  }

  return (
    <div className="ex-modal-backdrop" role="dialog" aria-modal="true" aria-label="Account password">
      <form
        className="ex-modal"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="ex-modal-head">
          <h2>{hasPassword ? "Change your password" : "Create a password"}</h2>
          <button type="button" className="modal-close-inline" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
          {hasPassword
            ? "This signs you out on your other devices."
            : "Next time you can sign in without adding a code to your game."}
        </p>
        <div className="ex-alert ex-alert-error ex-modal-error">
          <span>
            <strong>Do not use your Roblox password.</strong> Make up a new one just for this site.
          </span>
        </div>
        {error ? (
          <div className="ex-alert ex-alert-error ex-modal-error" role="alert">
            <span>{error}</span>
          </div>
        ) : null}
        <input type="text" autoComplete="username" value={username} readOnly hidden />
        {hasPassword ? (
          <div className="ex-field">
            <label htmlFor="ex-current-pass">
              Current password (leave blank if you just signed in with a game code)
            </label>
            <input
              id="ex-current-pass"
              type="password"
              autoComplete="current-password"
              className="ex-input"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </div>
        ) : null}
        <div className="ex-field">
          <label htmlFor="ex-new-pass">New password ({MIN_PASSWORD_LENGTH}+ characters)</label>
          <input
            id="ex-new-pass"
            type="password"
            autoComplete="new-password"
            className="ex-input"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            {hasPassword ? "Cancel" : "Not now"}
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ flex: 1 }}
            disabled={saving || next.length < MIN_PASSWORD_LENGTH}
            data-testid="password-save"
          >
            {saving ? "Saving..." : "Save password"}
          </button>
        </div>
      </form>
    </div>
  );
}
