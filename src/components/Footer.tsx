import Link from "next/link";
import { GITHUB_URL } from "@/lib/site";
import { Brand } from "./Brand";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-inner">
          <Brand subtitle="Free & open-source Roblox playtest queue for TikTok LIVE" />
          <nav className="footer-links" aria-label="Footer">
            <Link href="/app">Web App</Link>
            <Link href="/exchange">Playtest Exchange</Link>
            <a href="#get-the-app">Windows App</a>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <a href="#features">Features</a>
            <a href="#setup">OBS Setup</a>
            <a href="#faq">FAQ</a>
            <a href="#top">Top ↑</a>
          </nav>
        </div>
        <p className="disclaimer">
          Not affiliated with or endorsed by Roblox Corporation or TikTok. Roblox and TikTok are trademarks of
          their respective owners.
        </p>
      </div>
    </footer>
  );
}
