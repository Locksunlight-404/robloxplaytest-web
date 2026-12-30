import Image from "next/image";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import "./home.css";

/** The play mark sits on the join. Each half is cut from the other side's colour. */
function SplitMark() {
  return (
    <svg className="home-mark" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <clipPath id="home-mark-shape">
          <path d="M66 28q-18-10-18 11v122q0 21 18 11l106-61q18-11 0-22z" />
        </clipPath>
      </defs>
      <g clipPath="url(#home-mark-shape)">
        <rect className="home-mark-night" width="200" height="200" />
        <rect className="home-mark-day" width="200" height="200" />
      </g>
    </svg>
  );
}

export default function Home() {
  return (
    <main className="home">
      <h1 className="home-brand">
        <Brand icon="site" />
      </h1>

      <Link href="/stream" className="door door-night">
        <span className="door-body">
          <Image src="/brand-icon.svg" alt="" width={64} height={64} />
          <span className="door-title">I stream on TikTok</span>
          <span className="door-text">Let your chat queue up Roblox games, and show the queue live on screen.</span>
          <span className="door-button">Go to the Stream Queue</span>
        </span>
      </Link>

      <Link href="/community" className="door door-day">
        <span className="door-body">
          <Image src="/community-icon.svg" alt="" width={64} height={64} />
          <span className="door-title">I make Roblox games</span>
          <span className="door-text">Get your game tested by other creators. Test one, get one back.</span>
          <span className="door-button">Go to the Creator Community</span>
        </span>
      </Link>

      <SplitMark />
      <p className="home-note">Both are free. Not affiliated with Roblox or TikTok.</p>
    </main>
  );
}
