import Link from "next/link";
import { STREAM_NAME } from "@/lib/site";
import { Brand } from "./Brand";

const NAV = [
  { href: "#setup", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#preview", label: "Screenshots" },
  { href: "#get-the-app", label: "Download" },
  { href: "#faq", label: "Questions" },
];

export function Header() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand-link" aria-label="RobloxPlaytest home">
          <Brand icon="stream" name={STREAM_NAME} />
        </Link>
        <nav className="site-nav" aria-label="Primary">
          {NAV.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <Link href="/app" className="btn btn-primary header-cta">
          Open the app
        </Link>
      </div>
    </header>
  );
}
