import Link from "next/link";
import { GITHUB_URL, SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { Brand } from "./Brand";
import { GithubIcon } from "./Icons";

const NAV = [
  { href: "#setup", label: "How It Works" },
  { href: "#features", label: "Features" },
  { href: "#preview", label: "Preview" },
  { href: "#get-the-app", label: "Download" },
  { href: "/exchange", label: "Playtest Exchange" },
  { href: "#faq", label: "FAQ" },
];

export function Header() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="#top" className="brand-link" aria-label={`${SITE_NAME} home`}>
          <Brand subtitle={SITE_TAGLINE} />
        </a>

        <nav className="site-nav" aria-label="Primary">
          {NAV.map((item) =>
            item.href.startsWith("/") ? (
              <Link key={item.href} href={item.href}>
                {item.label}
              </Link>
            ) : (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ),
          )}
        </nav>

        <div className="header-actions">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="header-icon-btn"
            aria-label="View source code on GitHub"
            title="Open source on GitHub"
          >
            <GithubIcon size={18} />
          </a>
          <Link href="/app" className="btn btn-primary btn-sm header-cta">
            Open Web App
          </Link>
        </div>
      </div>
    </header>
  );
}
