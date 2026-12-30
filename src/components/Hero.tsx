import Link from "next/link";
import { HeroLiveDemo } from "./HeroLiveDemo";
import { VideoTourButton } from "./VideoTourButton";

export function Hero() {
  return (
    <section className="hero">
      <div className="container">
        <div className="stream-hero-top">
          <h1>Your chat picks the games. You just play.</h1>
          <div>
            <p className="stream-hero-sub">
              Viewers type <code>!play</code> in your TikTok LIVE, and their Roblox game joins a queue everyone can
              see on screen. It is free, and you never log in to TikTok or Roblox.
            </p>
            <div className="hero-actions">
              <Link href="/app" className="btn btn-primary btn-lg">
                Open the app
              </Link>
              <a href="#get-the-app" className="btn btn-secondary btn-lg">
                Get it for Windows
              </a>
              <VideoTourButton />
            </div>
          </div>
        </div>
        <HeroLiveDemo />
      </div>
    </section>
  );
}
