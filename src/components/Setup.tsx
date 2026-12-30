"use client";

import Link from "next/link";
import { useState } from "react";
import { OBS_OVERLAY_URL } from "@/lib/site";
import { CopyButton } from "./CopyButton";
import { GlobeIcon, MonitorIcon } from "./Icons";
import { SectionHead } from "./SectionHead";

type SetupMode = "web" | "windows";

export function Setup() {
  const [mode, setMode] = useState<SetupMode>("web");

  return (
    <section id="setup" className="section section-alt">
      <div className="container">
        <SectionHead tag="How it works" title="Go live in 60 seconds">
          Works with OBS Studio and TikTok LIVE Studio. Zero TikTok or Roblox login.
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
              <GlobeIcon size={15} />
              Web App
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "windows"}
              className={`setup-tab${mode === "windows" ? " active" : ""}`}
              onClick={() => setMode("windows")}
              data-testid="setup-tab-windows"
            >
              <MonitorIcon size={15} />
              Windows App
            </button>
          </div>
        </div>

        {mode === "web" ? (
          <ol className="setup-rail" data-testid="setup-steps-web">
            <li className="setup-rail-item">
              <span className="step-index">01</span>
              <div className="setup-rail-body">
                <h3>Connect your @username</h3>
                <p>
                  Open <Link href="/app">/app</Link>, type your TikTok <code>@username</code>, and click{" "}
                  <strong>Connect</strong>. No download or account login.
                </p>
              </div>
            </li>
            <li className="setup-rail-item">
              <span className="step-index">02</span>
              <div className="setup-rail-body">
                <h3>Drop the overlay into OBS or LIVE Studio</h3>
                <p>
                  Click <strong>Copy OBS URL</strong> and paste it into a Browser Source sized to{" "}
                  <code>520×740</code>.
                </p>
              </div>
            </li>
            <li className="setup-rail-item">
              <span className="step-index">03</span>
              <div className="setup-rail-body">
                <h3>Let chat run the queue</h3>
                <p>
                  Viewers enter with <code>!play</code>, check in with <code>!here</code>, and you launch
                  games straight in Roblox Player.
                </p>
              </div>
            </li>
          </ol>
        ) : (
          <ol className="setup-rail" data-testid="setup-steps-windows">
            <li className="setup-rail-item">
              <span className="step-index">01</span>
              <div className="setup-rail-body">
                <h3>Open RobloxPlaytest</h3>
                <p>
                  Launch the Windows app and pick standard or gift-bumped queue mode in the 20-second
                  startup wizard.
                </p>
              </div>
            </li>
            <li className="setup-rail-item">
              <span className="step-index">02</span>
              <div className="setup-rail-body">
                <h3>Add the local overlay</h3>
                <p>
                  Use the built-in Pop-Out Window, or add a Browser Source (<code>520×740</code>) with:
                </p>
                <div className="copy-row">
                  <code>{OBS_OVERLAY_URL}</code>
                  <CopyButton value={OBS_OVERLAY_URL} />
                </div>
              </div>
            </li>
            <li className="setup-rail-item">
              <span className="step-index">03</span>
              <div className="setup-rail-body">
                <h3>Connect &amp; play</h3>
                <p>
                  Type your TikTok <code>@username</code>, click <strong>Connect</strong>, and let{" "}
                  <code>!play</code> and <code>!here</code> handle the rest.
                </p>
              </div>
            </li>
          </ol>
        )}
      </div>
    </section>
  );
}
