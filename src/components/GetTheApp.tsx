"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { INSTALL_STEPS, REQUIREMENTS } from "@/lib/content";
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
        // User cancelled share sheet or browser rejected; fall back to copy below.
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
        <SectionHead tag="Free & open source" title={`Use ${SITE_NAME} on Web or Windows`}>
          100% free and open source on GitHub. Run straight in your browser or install the Windows desktop
          app with automatic startup updates.
        </SectionHead>

        <div className="download-grid">
          <div className="download-card">
            <div className="download-head">
              <Image
                src="/brand-icon.svg"
                alt=""
                width={48}
                height={48}
                className="download-icon-img"
              />
              <div>
                <h3>{SITE_NAME} for Windows</h3>
                <p className="muted">
                  {version ? `Version ${version}` : "Latest version"} · Windows Installer (.exe) ·
                  Auto-updates
                </p>
              </div>
            </div>

            {/* MOBILE-ONLY PC INSTALL INSTRUCTIONS */}
            <div className="mobile-pc-box" data-testid="mobile-pc-guide">
              <div className="mobile-pc-title">
                <span aria-hidden="true">💻</span>
                Viewing on your phone? Install on your Windows PC
              </div>
              <p>
                <strong>{SITE_NAME}</strong> is a Windows desktop app that runs alongside Roblox and OBS.
                Send this link to your PC so it is ready next time you sit down to stream:
              </p>
              <ol className="mobile-pc-steps">
                <li>Open this page on your Windows 10 or 11 PC.</li>
                <li>Download and run <strong>RobloxPlaytest-Setup.exe</strong>.</li>
                <li>Click <strong>More info</strong>, then <strong>Run anyway</strong> on Windows SmartScreen.</li>
                <li>Open {SITE_NAME} and enter your TikTok <code>@username</code> (no login needed).</li>
              </ol>
              <div className="download-actions">
                <Link href="/app" className="btn btn-primary btn-lg btn-block">
                  Open Web App (No Download)
                </Link>
                <button
                  type="button"
                  className="btn btn-secondary btn-block"
                  onClick={handleShareOrCopyForPc}
                  data-testid="mobile-share-pc-btn"
                >
                  {linkCopied ? "✓ Link copied for your PC!" : "Send / Copy PC Installer Link"}
                </button>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-block"
                >
                  <span aria-hidden="true">🔍</span>
                  View Source Code on GitHub (100% Open Source)
                </a>
              </div>
            </div>

            {/* DESKTOP DIRECT DOWNLOAD ACTIONS */}
            <div className="desktop-download-block">
              {ready ? (
                <div className="download-actions">
                  <Link href="/app" className="btn btn-primary btn-lg btn-block">
                    Open Web App (No Download)
                  </Link>
                  <a href={DOWNLOAD_URL} className="btn btn-secondary btn-lg btn-block" data-testid="download-btn">
                    <span aria-hidden="true">⬇</span>
                    Download RobloxPlaytest-Setup.exe (Windows)
                  </a>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-block"
                    data-testid="github-source-btn"
                  >
                    <span aria-hidden="true">🔍</span>
                    View Source Code on GitHub (100% Open Source)
                  </a>
                </div>
              ) : (
                <>
                  <span className="btn btn-disabled btn-lg btn-block" aria-disabled="true" data-testid="download-btn">
                    Download coming soon
                  </span>
                  <p className="soon-note">We are putting the finishing touches on the first public release. Check back shortly!</p>
                </>
              )}
            </div>

            <div className="smartscreen-box">
              <div className="smartscreen-title">
                <span aria-hidden="true">🛡️</span>
                Safe &amp; open source: Windows SmartScreen guide
              </div>
              <p>
                Because this is a free community app without a paid Microsoft signing certificate, Windows
                may show <strong>&quot;Windows protected your PC&quot;</strong> when you run the installer.
                Click <strong>More info</strong>, then <strong>Run anyway</strong> to install. You can read
                every line of code on{" "}
                <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                  GitHub
                </a>{" "}
                first.
              </p>
            </div>

            <h4>What you need</h4>
            <ul className="req-list">
              {REQUIREMENTS.map((r) => (
                <li key={r}>
                  <span className="check" aria-hidden="true">
                    ✓
                  </span>
                  {r}
                </li>
              ))}
            </ul>
          </div>

          <ol className="install-steps">
            {INSTALL_STEPS.map((s, i) => (
              <li key={s.title} className="card">
                <span className="step-num">{String(i + 1).padStart(2, "0")}</span>
                <div className="install-step-body">
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                  {i === 1 ? (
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
                            sizes="(max-width: 600px) 45vw, 260px"
                          />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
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
