"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { APP_VERSION, DOWNLOAD_URL, GITHUB_URL, SITE_NAME } from "@/lib/site";
import { isMobileViewport } from "@/lib/viewport";
import { DownloadIcon, GithubIcon, GlobeIcon, ShieldCheckIcon } from "./Icons";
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
  "Instant overlay URL for OBS & TikTok LIVE Studio",
  "Phone remote control via QR code from anywhere",
];

const WINDOWS_POINTS = [
  "Runs 100% locally on your PC with unlimited sessions",
  "Built-in frameless Pop-Out Window & local OBS overlay",
  "Automatic updates on startup (Windows 10/11)",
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
    <section id="get-the-app" className="section">
      <div className="container">
        <SectionHead tag="Download or run online" title={`Choose how you run ${SITE_NAME}`}>
          Both versions are 100% free, open source, and require zero TikTok or Roblox login.
        </SectionHead>

        <div className="platform-grid">
          {/* OPTION 1: WEB APP */}
          <article className="platform-card platform-card-web">
            <div className="platform-card-top">
              <span className="platform-badge badge-cyan">Fastest start · Zero install</span>
              <div className="platform-head">
                <div className="platform-icon icon-cyan" aria-hidden="true">
                  <GlobeIcon size={21} />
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
              <div className="desktop-download-block">
                {ready ? (
                  <a
                    href={DOWNLOAD_URL}
                    className="btn btn-secondary btn-lg btn-block"
                    data-testid="download-btn"
                  >
                    <DownloadIcon size={17} />
                    Download for Windows (.exe)
                  </a>
                ) : (
                  <span className="btn btn-disabled btn-lg btn-block" aria-disabled="true" data-testid="download-btn">
                    Download coming soon
                  </span>
                )}
              </div>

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

              <details className="smartscreen-accordion">
                <summary>
                  <span className="smartscreen-summary-label">
                    <ShieldCheckIcon size={15} />
                    Windows SmartScreen help (More info → Run anyway)
                  </span>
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

        <div className="oss-strip">
          <div className="oss-strip-copy">
            <GithubIcon size={20} />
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
