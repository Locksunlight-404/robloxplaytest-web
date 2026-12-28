import { Brand } from "./Brand";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <Brand subtitle="Smooth Roblox playtest streams on TikTok LIVE" />
        <nav className="footer-links" aria-label="Footer">
          <a href="#get-the-app">Download</a>
          <a href="#features">Features</a>
          <a href="#setup">Setup</a>
          <a href="#faq">FAQ</a>
          <a href="#top">Back to top ↑</a>
        </nav>
      </div>
      <p className="container disclaimer">
        Not affiliated with or endorsed by Roblox Corporation or TikTok. Roblox and TikTok are trademarks of
        their respective owners.
      </p>
    </footer>
  );
}
