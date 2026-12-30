import Link from "next/link";
import { DownloadIcon } from "./Icons";
import { HeroLiveDemo } from "./HeroLiveDemo";
import { VideoTourButton } from "./VideoTourButton";

export function Hero() {
  return (
    <section className="hero">
      <div className="container hero-inner">
        <div className="hero-head">
          <p className="hero-kicker">Free &amp; open source · Web, Windows &amp; GitHub</p>
          <h1>
            Turn TikTok LIVE chat into an{" "}
            <span className="gradient-text">automatic Roblox playtest queue</span>
          </h1>
        </div>

        <div className="hero-body">
          <p className="hero-sub">
            Enter your TikTok <code>@username</code> with zero login. Viewers queue games with{" "}
            <code>!play</code>, optionally bump with gifts, and check in with <code>!here</code> in OBS
            or TikTok LIVE Studio.
          </p>

          <div className="hero-actions">
            <Link href="/app" className="btn btn-primary btn-lg">
              Open Web App
            </Link>
            <a href="#get-the-app" className="btn btn-secondary btn-lg hero-win-desktop">
              <DownloadIcon size={17} />
              Download for Windows
            </a>
            <a href="#get-the-app" className="btn btn-secondary btn-lg hero-win-mobile">
              Windows PC App
            </a>
            <VideoTourButton />
          </div>
        </div>

        <div className="hero-stage">
          <HeroLiveDemo />
        </div>
      </div>
    </section>
  );
}
