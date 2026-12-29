import Link from "next/link";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { Brand } from "./Brand";

const NAV = [
  { href: "#pain-points", label: "Before & After" },
  { href: "#features", label: "Features" },
  { href: "#dashboard", label: "Dashboard" },
  { href: "#overlay", label: "Overlay" },
  { href: "#setup", label: "OBS Setup" },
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
          {NAV.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <Link href="/app" className="btn btn-primary btn-sm">
          Open Web App
        </Link>
      </div>
    </header>
  );
}
