"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { APP_VERSION, DOWNLOAD_URL, GITHUB_URL, SITE_NAME } from "@/lib/site";
import { isMobileViewport } from "@/lib/viewport";
import { Lightbox } from "./Lightbox";
import { SectionHead } from "./SectionHead";

type SmartScreenShot = {
  src: string;
  label: string;
  alt: string;
  width: number;
  height: number;
};

const SMARTSCREEN_SHOTS: SmartScreenShot[] = [
  {
    src: "/media/smartscreen-step1.png",
    label: "1. Click More info",
    alt: "Windows SmartScreen Step 1: click More info",
    width: 535,
    height: 501,
  },
  {
    src: "/media/smartscreen-step2.png",
    label: "2. Click Run anyway",
    alt: "Windows SmartScreen Step 2: click Run anyway for RobloxPlaytest-Setup.exe",
    width: 533,
    height: 497,
  },
];

const WEB_POINTS = [
  "Runs straight in Chrome, Edge, Safari, or mobile",
  "Instant cloud overlay URL for OBS & TikTok LIVE Studio",
  "Phone remote control via QR code from anywhere",
];

const WINDOWS_POINTS = [
  "100% local on your PC with no cloud session limits",
  "Built-in frameless Pop-Out Window & local OBS overlay",
  "Automatic silent updates on startup (Windows 10/11)",
];

export function GetTheApp() {
  const [zoomed, setZoomed] = useState<SmartScreenShot | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [version, setVersion] = useState(APP_VERSION);
  const ready = DOWNLOAD_URL.length > 0;

  useEffect(() => {
    let cancelled = false;

    async function loadLatestVersion() {
      try {
        const res = await fetch("/api/latest-version");
        if (!res.ok) return;
        const data = (await res.json()) as { version?: unknown };
        if (!cancelled && typeof data?.version === "string" && data.version.trim()) {
          setVersion(data.version.trim());
        }
      } catch {
        // Keep fallback APP_VERSION if offline or unreachable.
      }
    }

    void loadLatestVersion();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleShareOrCopyForPc() {
    const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/#get-the-app` : "";
    if (!shareUrl) return;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${SITE_NAME} for Windows`,
          text: `Open this on your Windows PC to install ${SITE_NAME}:`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall back to clipboard copy.
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const helper = document.createElement("textarea");
      helper.value = shareUrl;
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
    }
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2200);
  }

  return (
    <section id="get-the-app" className="section section-highlight">
      <div className="container">
        <SectionHead tag="Free & open source" title={`Choose how you run ${SITE_NAME}`}>
          Both versions are 100% free, open source, and require zero TikTok or Roblox login.
        </SectionHead>

        <div className="platform-grid">
          {/* OPTION 1: WEB APP */}
          <article className="platform-card platform-card-web">
            <div className="platform-card-top">
              <span className="platform-badge badge-cyan">Fastest start · Zero install</span>
              <div className="platform-head">
                <div className="platform-icon icon-cyan" aria-hidden="true">
                  🌐
                </div>
                <div>
                  <h3>Web App</h3>
                  <p className="muted">Any browser · Windows, Mac &amp; mobile</p>
                </div>
              </div>
            </div>

            <ul className="platform-list">
              {WEB_POINTS.map((point) => (
                <li key={point}>
                  <span className="check" aria-hidden="true">✓</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="platform-cta">
              <Link href="/app" className="btn btn-primary btn-lg btn-block">
                Open Web App →
              </Link>
              <p className="platform-meta">No download, no account, ready in 10 seconds.</p>
            </div>
          </article>

          {/* OPTION 2: WINDOWS DESKTOP APP */}
          <article className="platform-card platform-card-win">
            <div className="platform-card-top">
              <span className="platform-badge badge-green">
                Windows 10/11 · {version || "Latest"}
              </span>
              <div className="platform-head">
                <Image
                  src="/brand-icon.svg"
                  alt=""
                  width={44}
                  height={44}
                  className="platform-brand-img"
                />
                <div>
                  <h3>Windows Desktop App</h3>
                  <p className="muted">Single installer (.exe) · Auto-updates</p>
                </div>
              </div>
            </div>

            <ul className="platform-list">
              {WINDOWS_POINTS.map((point) => (
                <li key={point}>
                  <span className="check" aria-hidden="true">✓</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="platform-cta">
              {/* Desktop: Direct .exe installer */}
              <div className="desktop-download-block">
                {ready ? (
                  <a
                    href={DOWNLOAD_URL}
                    className="btn btn-secondary btn-lg btn-block"
                    data-testid="download-btn"
                  >
                    <span aria-hidden="true">⬇</span>
                    Download for Windows (.exe)
                  </a>
                ) : (
                  <span className="btn btn-disabled btn-lg btn-block" aria-disabled="true" data-testid="download-btn">
                    Download coming soon
                  </span>
                )}
              </div>

              {/* Mobile: Compact PC handoff button */}
              <div className="mobile-pc-cta" data-testid="mobile-pc-guide">
                <button
                  type="button"
                  className="btn btn-secondary btn-lg btn-block"
                  onClick={handleShareOrCopyForPc}
                  data-testid="mobile-share-pc-btn"
                >
                  {linkCopied ? "✓ Link copied for your PC!" : "Send Installer Link to Your PC"}
                </button>
              </div>

              {/* Collapsible SmartScreen help (keeps card crisp, screenshots 1 click away) */}
              <details className="smartscreen-accordion">
                <summary>
                  <span>🛡️ Windows SmartScreen help (More info → Run anyway)</span>
                </summary>
                <div className="smartscreen-accordion-body">
                  <p>
                    Because this is a free open-source app without a paid Microsoft signing certificate,
                    Windows may show <strong>&quot;Windows protected your PC&quot;</strong>. Click{" "}
                    <strong>More info</strong>, then <strong>Run anyway</strong>.
                  </p>
                  <div className="smartscreen-shots">
                    {SMARTSCREEN_SHOTS.map((shot) => (
                      <button
                        key={shot.src}
                        type="button"
                        className="smartscreen-shot-btn"
                        onClick={() => {
                          if (!isMobileViewport()) setZoomed(shot);
                        }}
                        aria-label={`Enlarge ${shot.alt}`}
                      >
                        <span className="smartscreen-shot-label">{shot.label}</span>
                        <Image
                          src={shot.src}
                          alt={shot.alt}
                          width={shot.width}
                          height={shot.height}
                          sizes="(max-width: 600px) 44vw, 220px"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </details>
            </div>
          </article>
        </div>

        {/* Clean open-source trust strip */}
        <div className="oss-strip">
          <div className="oss-strip-copy">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <div>
              <strong>100% Free &amp; Open Source on GitHub</strong>
              <span>Inspect every line of code, report issues, or build it yourself. No paywalls or subscriptions.</span>
            </div>
          </div>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
            data-testid="github-source-btn"
          >
            View Source on GitHub ↗
          </a>
        </div>
      </div>

      {zoomed ? (
        <Lightbox
          src={zoomed.src}
          alt={zoomed.alt}
          width={zoomed.width}
          height={zoomed.height}
          onClose={() => setZoomed(null)}
        />
      ) : null}
    </section>
  );
}
