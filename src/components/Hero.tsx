import Image from "next/image";
import { SITE_NAME } from "@/lib/site";
import { BrowserFrame } from "./BrowserFrame";
import { VideoTourButton } from "./VideoTourButton";

const TRUST = [
  { tone: "green", label: "No TikTok or Roblox login" },
  { tone: "amber", label: "Optional TikTok gift bumping" },
  { tone: "cyan", label: "One-click Roblox launch" },
  { tone: "green", label: "Transparent OBS overlay" },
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
            No TikTok or Roblox login required. Just enter your TikTok <code>@username</code>, click{" "}
            <strong>Connect</strong>, and viewers can queue games with <code>!play</code>, optionally bump
            their spot with TikTok gifts, confirm with <code>!here</code>, and see everything live on your OBS
            overlay.
          </p>

          <div className="hero-actions">
            <a href="#get-the-app" className="btn btn-primary btn-lg">
              <span aria-hidden="true">⬇</span>
              Get {SITE_NAME}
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
