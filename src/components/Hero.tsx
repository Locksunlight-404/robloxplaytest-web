import Image from "next/image";
import Link from "next/link";
import { SITE_NAME } from "@/lib/site";
import { BrowserFrame } from "./BrowserFrame";
import { VideoTourButton } from "./VideoTourButton";

const TRUST = [
  { tone: "green", label: "Run free in browser or Windows app" },
  { tone: "green", label: "No TikTok or Roblox login" },
  { tone: "amber", label: "Optional TikTok gift bumping" },
  { tone: "cyan", label: "Transparent OBS overlay & phone remote" },
];

export function Hero() {
  return (
    <section className="hero">
      <div className="container hero-inner">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            Built for Roblox playtesters on TikTok LIVE
          </div>
          <h1>
            Turn TikTok LIVE chat into an{" "}
            <span className="gradient-text">automatic Roblox playtest queue</span>
          </h1>
          <p className="hero-sub">
            No download or login required. Launch the free web app right in your browser (or grab the Windows
            installer), enter your TikTok <code>@username</code>, and viewers can queue games with{" "}
            <code>!play</code>, optionally bump their spot with TikTok gifts, and confirm with <code>!here</code>.
          </p>

          <div className="hero-actions">
            <Link href="/app" className="btn btn-primary btn-lg">
              Launch Web App (Free)
            </Link>
            <a href="#get-the-app" className="btn btn-secondary btn-lg">
              <span aria-hidden="true">⬇</span>
              Windows App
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
          <BrowserFrame address={`${SITE_NAME} : Streamer Dashboard`} chip="LIVE QUEUE">
            <Image
              src="/media/01-dashboard-playing.png"
              alt={`${SITE_NAME} streamer dashboard showing an active Roblox playtest queue`}
              width={2880}
              height={1800}
              sizes="(max-width: 1100px) 100vw, 1040px"
              priority
              className="hero-screenshot"
            />
          </BrowserFrame>
        </div>
      </div>
    </section>
  );
}
