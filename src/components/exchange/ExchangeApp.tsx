"use client";

import { useCallback, useEffect, useState } from "react";
import { ActiveTest } from "@/components/exchange/ActiveTest";
import { AddGame } from "@/components/exchange/AddGame";
import { ExchangeHeader } from "@/components/exchange/ExchangeHeader";
import { GameHeading } from "@/components/exchange/GameHeading";
import { PasswordModal } from "@/components/exchange/PasswordModal";
import { SignInModal } from "@/components/exchange/SignInModal";
import type { ExchangeMyGameDTO, ExchangeOverviewDTO } from "@/lib/exchange/types";
import "@/app/community/community.css";

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

function queueStatus(game: ExchangeMyGameDTO): string {
  if (game.turnsLeft === 0) return "Not in the queue. Test a game to put it back in.";
  const turns = `${plural(game.turnsLeft, "test")} to come`;
  if (game.position === null) return `Being tested now · ${turns}`;
  return `${game.position === 1 ? "Next" : ordinal(game.position)} in the queue · ${turns}`;
}

async function fetchOverview(skipped: string[]): Promise<ExchangeOverviewDTO> {
  const qs = skipped.length > 0 ? `?skip=${skipped.map(encodeURIComponent).join(",")}` : "";
  const res = await fetch(`/api/exchange/overview${qs}`, { cache: "no-store" });
  const data = (await res.json()) as ExchangeOverviewDTO & { error?: string };
  if (!res.ok) throw new Error(data.error || "Could not load the page. Please refresh.");
  return data;
}

export function ExchangeApp() {
  const [overview, setOverview] = useState<ExchangeOverviewDTO | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");
  const [skipped, setSkipped] = useState<string[]>([]);
  const [signInOpen, setSignInOpen] = useState<boolean>(false);
  /** The game someone tapped before signing in, so it can start once they are in. */
  const [wantedGameId, setWantedGameId] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState<boolean>(false);
  const [addingAnother, setAddingAnother] = useState<boolean>(false);

  const load = useCallback(async (skip: string[]) => {
    try {
      const data = await fetchOverview(skip);
      setOverview(data);
      setServerOffsetMs(Date.parse(data.serverNow) - Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the page. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchOverview([])
      .then((data) => {
        if (cancelled) return;
        setOverview(data);
        setServerOffsetMs(Date.parse(data.serverNow) - Date.now());
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the page. Please refresh.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function post(path: string, body: unknown, fallback: string): Promise<boolean> {
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || fallback);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
      return false;
    } finally {
      setBusy(false);
      await load(skipped);
    }
  }

  function skipTo(next: string[]) {
    setSkipped(next);
    void load(next);
  }

  async function startTest(gameId: string) {
    if (!overview?.profile) {
      setWantedGameId(gameId);
      setSignInOpen(true);
      return;
    }
    await beginTest(gameId);
  }

  async function beginTest(gameId: string) {
    if (await post("/api/exchange/sessions/start", { gameId }, "Could not start the test.")) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function rate(playtestId: string, rating: "helpful" | "low_effort") {
    if (
      rating === "low_effort" &&
      !window.confirm("Mark this as not useful? You get your turn back, and the tester loses the one they earned.")
    ) {
      return;
    }
    if (await post("/api/exchange/reviews", { playtestId, rating }, "Could not save that.")) {
      setSuccess(rating === "helpful" ? "Thanks! That helps us spot good testers." : "Done. You have your turn back.");
    }
  }

  async function signOut() {
    if (
      overview?.profile &&
      !overview.profile.ownerVerified &&
      !window.confirm(
        "This profile is only saved in this browser. If you sign out you will lose it. Sign out anyway?",
      )
    ) {
      return;
    }
    await fetch("/api/exchange/auth/logout", { method: "POST" });
    setSuccess("");
    setAddingAnother(false);
    skipTo([]);
  }

  const profile = overview?.profile ?? null;
  const myGames = overview?.myGames ?? [];
  const next = overview?.nextGame ?? null;
  const isNew = !profile || (profile.completedPlaytests === 0 && myGames.length === 0);

  return (
    <div className="ex-shell">
      <ExchangeHeader
        profile={profile}
        loading={loading}
        onSignIn={() => setSignInOpen(true)}
        onPassword={() => setPasswordOpen(true)}
        onSignOut={() => void signOut()}
      />

      {!loading && isNew && !overview?.activeTest ? (
        <section className="ex-intro">
          <div className="container">
          <h1>Get your game tested by other creators</h1>
          <p>Test one game, get one test back. It is free.</p>
          <ol>
            <li>
              <strong>Add your game.</strong> It joins the queue, and your first test is free.
            </li>
            <li>
              <strong>Test someone else&apos;s.</strong> Play for 8 minutes, then say what you liked and what
              confused you.
            </li>
            <li>
              <strong>Get one back.</strong> Every test you do puts your game back in the queue.
            </li>
          </ol>
          </div>
        </section>
      ) : null}

      <main className="container ex-main">

        {error ? (
          <div className="ex-alert ex-alert-error" role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Dismiss" onClick={() => setError("")}>
              ✕
            </button>
          </div>
        ) : null}
        {success ? (
          <div className="ex-alert ex-alert-success" role="status">
            <span>{success}</span>
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Dismiss" onClick={() => setSuccess("")}>
              ✕
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="ex-empty">Loading...</div>
        ) : overview?.activeTest ? (
          <ActiveTest
            key={overview.activeTest.id}
            test={overview.activeTest}
            serverOffsetMs={serverOffsetMs}
            onSent={(boosted) => {
              setSuccess(
                boosted
                  ? `Thank you! ${boosted} has earned another test.`
                  : "Thank you! You have earned a test. Add your game below to use it.",
              );
              void load(skipped);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onCancelled={() => skipTo([...skipped, overview.activeTest?.game.id ?? ""].filter(Boolean))}
          />
        ) : next ? (
          <section className="ex-panel ex-panel-main" data-testid="next-game">
            <GameHeading game={next} label="Next in the queue" />
            <div className="ex-look-at">
              <strong>What to look at</strong>
              <p>{next.focusPrompt}</p>
            </div>
            <div className="ex-actions">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={busy}
                onClick={() => void startTest(next.id)}
                data-testid="start-test"
              >
                Test this game (8 min)
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={busy}
                onClick={() => skipTo([...skipped, next.id])}
                data-testid="skip-game"
              >
                Can&apos;t play it? Skip
              </button>
            </div>
          </section>
        ) : overview ? (
          <div className="ex-empty" data-testid="queue-empty">
            <strong>{overview.onlySkippedLeft ? "That's every game in the queue" : "Nothing to test right now"}</strong>
            <p>
              {overview.onlySkippedLeft
                ? "You skipped the rest."
                : myGames.length > 0
                  ? "No other games are waiting. Check back soon."
                  : "Add your game and get in the queue early."}
            </p>
            {overview.onlySkippedLeft ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => skipTo([])}>
                Show them again
              </button>
            ) : null}
          </div>
        ) : null}

        {!loading && overview && !overview.activeTest ? (
          <section className="ex-section">
            <h2>{myGames.length > 1 ? "Your games" : "Your game"}</h2>
            {!profile ? (
              <div className="ex-panel">
                <p className="muted ex-hint">Sign in with your Roblox username to add your game. No Roblox password needed.</p>
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={() => setSignInOpen(true)}
                  data-testid="add-game-signin"
                >
                  Add your game
                </button>
              </div>
            ) : (
              <>
                {profile.bankedTurns > 0 ? (
                  <p className="ex-saved">
                    You have earned {plural(profile.bankedTurns, "test")}. Add your game to use{" "}
                    {profile.bankedTurns === 1 ? "it" : "them"}.
                  </p>
                ) : null}
                {myGames.map((game) => (
                  <div key={game.id} className="ex-panel" data-testid="my-game">
                    <GameHeading game={game}>
                      <div className="ex-game-creator">{queueStatus(game)}</div>
                      {game.testsReceived > 0 ? (
                        <div className="ex-game-creator">{plural(game.testsReceived, "test")} so far</div>
                      ) : null}
                    </GameHeading>
                  </div>
                ))}
                {myGames.length === 0 || addingAnother ? (
                  <AddGame
                    isFirst={myGames.length === 0}
                    onAdded={(offerPassword) => {
                      setAddingAnother(false);
                      setSuccess("Your game is in! You can delete the code from its description now.");
                      void load(skipped);
                      if (offerPassword) setPasswordOpen(true);
                    }}
                  />
                ) : (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAddingAnother(true)}>
                    + Add another game
                  </button>
                )}
              </>
            )}
          </section>
        ) : null}

        {overview && !overview.activeTest && myGames.length > 0 ? (
          <section className="ex-section">
            <h2>Feedback on your {myGames.length > 1 ? "games" : "game"}</h2>
            {overview.feedback.length === 0 ? (
              <div className="ex-empty">
                <p>Nothing yet. It shows up here as soon as someone tests your game.</p>
              </div>
            ) : (
              overview.feedback.map((item) => (
                <article key={item.id} className="ex-panel" data-testid="feedback">
                  <div className="ex-game-creator">
                    @{item.testerUsername}
                    {myGames.length > 1 ? ` on ${item.game.title}` : ""}
                  </div>
                  {item.screenshotDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.screenshotDataUrl} alt="Screenshot from the test" className="ex-report-shot" />
                  ) : null}
                  <div className="ex-look-at">
                    <strong>Liked</strong>
                    <p>{item.hookNote}</p>
                  </div>
                  <div className="ex-look-at">
                    <strong>Confusing or broken</strong>
                    <p>{item.fixNote}</p>
                  </div>
                  {item.status === "submitted" ? (
                    <div className="ex-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busy}
                        onClick={() => void rate(item.id, "helpful")}
                      >
                        Useful
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busy}
                        onClick={() => void rate(item.id, "low_effort")}
                      >
                        Not useful
                      </button>
                    </div>
                  ) : null}
                </article>
              ))
            )}
          </section>
        ) : null}
      </main>

      <footer className="ex-foot">
        <div className="container">Free to use. Not affiliated with or endorsed by Roblox Corporation.</div>
      </footer>

      {signInOpen ? (
        <SignInModal
          onClose={() => {
            setSignInOpen(false);
            setWantedGameId(null);
          }}
          onSignedIn={async (offerPassword) => {
            const gameId = wantedGameId;
            setWantedGameId(null);
            if (gameId) {
              await beginTest(gameId);
            } else {
              await load(skipped);
              setSuccess("You're signed in.");
            }
            setSignInOpen(false);
            if (offerPassword) setPasswordOpen(true);
          }}
        />
      ) : null}

      {passwordOpen && profile ? (
        <PasswordModal
          hasPassword={profile.hasPassword}
          username={profile.robloxUsername}
          onClose={() => setPasswordOpen(false)}
          onSaved={() => {
            setPasswordOpen(false);
            setSuccess("Password saved. Use it with your username next time you sign in.");
            void load(skipped);
          }}
        />
      ) : null}
    </div>
  );
}
