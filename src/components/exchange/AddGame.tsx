"use client";

import { useState } from "react";
import { CodeSteps } from "@/components/exchange/CodeSteps";
import type { ExchangeCodeDTO } from "@/lib/exchange/types";

export function AddGame({
  isFirst,
  onAdded,
}: {
  isFirst: boolean;
  onAdded: (offerPassword: boolean) => void;
}) {
  const [link, setLink] = useState<string>("");
  const [focus, setFocus] = useState<string>("");
  const [code, setCode] = useState<ExchangeCodeDTO | null>(null);
  const [error, setError] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);

  async function run(action: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const getCode = () =>
    run(async () => {
      const res = await fetch("/api/exchange/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ robloxInput: link, focusPrompt: focus }),
      });
      const data = (await res.json()) as { code?: ExchangeCodeDTO; error?: string };
      if (!res.ok || !data.code) throw new Error(data.error || "Could not get a code.");
      setCode(data.code);
    });

  const verify = () =>
    run(async () => {
      const res = await fetch("/api/exchange/games/verify", { method: "POST" });
      const data = (await res.json()) as { canCreatePassword?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || "Could not verify your game.");
      onAdded(Boolean(data.canCreatePassword));
    });

  const errorBox = error ? (
    <div className="ex-alert ex-alert-error ex-modal-error" role="alert">
      <span>{error}</span>
    </div>
  ) : null;

  if (code) {
    return (
      <div className="ex-panel">
        <h3>Prove it is your game</h3>
        <CodeSteps code={code} />
        {errorBox}
        <div className="ex-actions">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={busy}
            onClick={() => void verify()}
            data-testid="listing-verify"
          >
            {busy ? "Checking Roblox..." : "Verify and join the queue"}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={() => {
              setCode(null);
              setError("");
            }}
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="ex-panel"
      onSubmit={(e) => {
        e.preventDefault();
        void getCode();
      }}
    >
      <h3>Add your game</h3>
      <p className="muted ex-hint">
        {isFirst
          ? "It joins the queue straight away, and your first test is free."
          : "It gets a place in the queue the next time you test a game."}
      </p>
      <div className="ex-field">
        <label htmlFor="ex-game-link">Link to your Roblox game</label>
        <input
          id="ex-game-link"
          type="text"
          inputMode="url"
          className="ex-input"
          placeholder="https://www.roblox.com/games/..."
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
      </div>
      <div className="ex-field">
        <label htmlFor="ex-game-focus">What should testers look at?</label>
        <textarea
          id="ex-game-focus"
          className="ex-textarea"
          maxLength={240}
          placeholder="Does the tutorial make sense? Is the first boss too hard?"
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
        />
      </div>
      {errorBox}
      <button
        type="submit"
        className="btn btn-primary btn-lg"
        disabled={!link.trim() || focus.trim().length < 10 || busy}
        data-testid="listing-start"
      >
        {busy ? "Checking your game..." : "Next"}
      </button>
    </form>
  );
}
