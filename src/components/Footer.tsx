import Link from "next/link";
import { GITHUB_URL } from "@/lib/site";
import { Brand } from "./Brand";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-inner">
          <Link href="/" className="brand-link" aria-label="RobloxPlaytest home">
            <Brand icon="site" />
          </Link>
          <nav className="footer-links" aria-label="Footer">
            <Link href="/stream">TikTok Stream Queue</Link>
            <Link href="/community">Creator Community</Link>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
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
