"use client";

import Link from "next/link";
import { useState } from "react";
import { OBS_OVERLAY_URL } from "@/lib/site";
import { CopyButton } from "./CopyButton";
import { SectionHead } from "./SectionHead";

type SetupMode = "web" | "windows";

export function Setup() {
  const [mode, setMode] = useState<SetupMode>("web");

  return (
    <section id="setup" className="section section-alt">
      <div className="container">
        <SectionHead tag="OBS & LIVE Studio setup" title="Go live with your overlay in 60 seconds">
          Pick your version below for the exact steps in OBS Studio or TikTok LIVE Studio.
        </SectionHead>

        <div className="setup-tabs-wrap">
          <div className="setup-tabs" role="tablist" aria-label="Setup method">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "web"}
              className={`setup-tab${mode === "web" ? " active" : ""}`}
              onClick={() => setMode("web")}
              data-testid="setup-tab-web"
            >
              🌐 Web App
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "windows"}
              className={`setup-tab${mode === "windows" ? " active" : ""}`}
              onClick={() => setMode("windows")}
              data-testid="setup-tab-windows"
            >
              💻 Windows App
            </button>
          </div>
        </div>

        {mode === "web" ? (
          <ol className="setup-steps" data-testid="setup-steps-web">
            <li className="setup-step-card">
              <span className="step-num">01</span>
              <div className="setup-step-content">
                <h3>Open the Web App &amp; connect</h3>
                <p>
                  Visit <Link href="/app">/app</Link>, type your TikTok <code>@username</code>, and click{" "}
                  <strong>Connect</strong>. No download or TikTok login needed.
                </p>
              </div>
            </li>
            <li className="setup-step-card">
              <span className="step-num">02</span>
              <div className="setup-step-content">
                <h3>Add your live Overlay URL</h3>
                <p>
                  Click <strong>Copy Overlay URL</strong> in the dashboard and paste it into a Browser Source in
                  OBS Studio or TikTok LIVE Studio (recommended size: <code>520×740</code>).
                </p>
              </div>
            </li>
            <li className="setup-step-card">
              <span className="step-num">03</span>
              <div className="setup-step-content">
                <h3>Let chat run the queue</h3>
                <p>
                  Viewers queue games with <code>!play</code>, optionally bump with TikTok gifts, and check in
                  with <code>!here</code> while you focus on playing.
                </p>
              </div>
            </li>
          </ol>
        ) : (
          <ol className="setup-steps" data-testid="setup-steps-windows">
            <li className="setup-step-card">
              <span className="step-num">01</span>
              <div className="setup-step-content">
                <h3>Launch RobloxPlaytest</h3>
                <p>
                  Open <strong>RobloxPlaytest</strong> from your Desktop or Start Menu and finish the quick
                  Setup Wizard (choose standard or gift-bumped queue mode).
                </p>
              </div>
            </li>
            <li className="setup-step-card">
              <span className="step-num">02</span>
              <div className="setup-step-content">
                <h3>Add the local Browser Source</h3>
                <p>
                  In OBS Studio or TikTok LIVE Studio, add a Browser Source sized to <code>520×740</code>{" "}
                  using this local URL:
                </p>
                <div className="copy-row">
                  <code>{OBS_OVERLAY_URL}</code>
                  <CopyButton value={OBS_OVERLAY_URL} />
                </div>
              </div>
            </li>
            <li className="setup-step-card">
              <span className="step-num">03</span>
              <div className="setup-step-content">
                <h3>Connect &amp; launch in 1 click</h3>
                <p>
                  Enter your TikTok <code>@username</code>, click <strong>Connect</strong>, and open viewer games
                  straight in Roblox Player with one click.
                </p>
              </div>
            </li>
          </ol>
        )}
      </div>
    </section>
  );
}
