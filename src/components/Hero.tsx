import Link from "next/link";
import { GITHUB_URL } from "@/lib/site";
import { HeroLiveDemo } from "./HeroLiveDemo";
import { VideoTourButton } from "./VideoTourButton";

const TRUST = [
  { tone: "green", label: "100% free & open source on GitHub" },
  { tone: "green", label: "No TikTok or Roblox login" },
  { tone: "amber", label: "Optional TikTok gift bumping" },
  { tone: "cyan", label: "Transparent OBS overlay & phone remote" },
];

export function Hero() {
  return (
    <section className="hero">
      <div className="container hero-inner">
        <div className="hero-head">
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            100% Free &amp; Open Source · Web, Windows &amp; GitHub
          </div>
          <h1>
            Turn TikTok LIVE chat into an{" "}
            <span className="gradient-text">automatic Roblox playtest queue</span>
          </h1>
        </div>

        <div className="hero-body">
          <p className="hero-sub">
            Completely free and open source on GitHub, with no paywalls, no subscriptions, and no TikTok
            login. Run it straight in your browser or install the Windows desktop app, enter your TikTok{" "}
            <code>@username</code>, and viewers queue games with <code>!play</code> and check in with{" "}
            <code>!here</code>.
          </p>

          <div className="hero-actions">
            <Link href="/app" className="btn btn-primary btn-lg">
              Open Web App
            </Link>
            <a href="#get-the-app" className="btn btn-secondary btn-lg">
              <span aria-hidden="true">⬇</span>
              Download for Windows
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-lg"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
              </svg>
              GitHub
            </a>
            <VideoTourButton />
          </div>

          <ul className="trust-pills" aria-label="Key benefits">
            {TRUST.map((t) => (
              <li key={t.label}>
                <span className={`pill-dot dot-${t.tone}`} />
                {t.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="hero-stage">
          <HeroLiveDemo />
          <p className="stage-caption">
            Watch Notepad and chat spam disappear in seconds. Use the <strong>Before</strong> /{" "}
            <strong>After</strong> toggle above to compare anytime.
          </p>
        </div>
      </div>
    </section>
  );
}
