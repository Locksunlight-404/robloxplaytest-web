"use client";

import Image from "next/image";
import { useState } from "react";
import { DASHBOARD_PREVIEWS, OVERLAY_PREVIEWS, type PreviewShot } from "@/lib/content";
import { isMobileViewport } from "@/lib/viewport";
import { MonitorIcon, SmartphoneIcon } from "./Icons";
import { Lightbox } from "./Lightbox";
import { SectionHead } from "./SectionHead";

type PreviewKind = "dashboard" | "overlay";

export function ProductPreview() {
  const [kind, setKind] = useState<PreviewKind>("dashboard");
  const [dashIdx, setDashIdx] = useState(0);
  const [ovIdx, setOvIdx] = useState(0);
  const [zoomed, setZoomed] = useState<PreviewShot | null>(null);

  const shots = kind === "dashboard" ? DASHBOARD_PREVIEWS : OVERLAY_PREVIEWS;
  const activeIdx = kind === "dashboard" ? dashIdx : ovIdx;
  const current = shots[activeIdx] ?? shots[0];

  function selectSubTab(index: number) {
    if (kind === "dashboard") setDashIdx(index);
    else setOvIdx(index);
  }

  return (
    <section id="preview" className="section section-alt">
      <div className="container">
        <SectionHead tag="Product preview" title="See the dashboard and live overlay">
          Real screenshots of the current app with matched Roblox icons, synced timers, and gift-bumped queue
          badges.
        </SectionHead>

        {/* Primary switcher + sub-tabs ALWAYS above the preview so mobile taps update right in view */}
        <div className="preview-controls">
          <div className="setup-tabs" role="tablist" aria-label="Preview view">
            <button
              type="button"
              role="tab"
              aria-selected={kind === "dashboard"}
              className={`setup-tab${kind === "dashboard" ? " active" : ""}`}
              onClick={() => setKind("dashboard")}
              data-testid="preview-mode-dashboard"
            >
              <MonitorIcon size={15} />
              Streamer Dashboard
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={kind === "overlay"}
              className={`setup-tab${kind === "overlay" ? " active" : ""}`}
              onClick={() => setKind("overlay")}
              data-testid="preview-mode-overlay"
            >
              <SmartphoneIcon size={15} />
              Live Stream Overlay
            </button>
          </div>

          <div className="preview-subtabs" role="tablist" aria-label="Screen state">
            {shots.map((shot, i) => (
              <button
                key={shot.id}
                type="button"
                role="tab"
                aria-selected={i === activeIdx}
                className={`preview-subtab${i === activeIdx ? " active" : ""}`}
                onClick={() => selectSubTab(i)}
                data-testid={`preview-tab-${shot.id}`}
              >
                {shot.label}
              </button>
            ))}
          </div>
        </div>

        <div className={`preview-stage kind-${kind}`}>
          <button
            type="button"
            className={`preview-frame kind-${kind}`}
            onClick={() => {
              if (!isMobileViewport()) setZoomed(current);
            }}
            aria-label={`Inspect ${current.title}`}
          >
            <Image
              key={current.src}
              src={current.src}
              alt={current.title}
              width={current.width}
              height={current.height}
              sizes={kind === "overlay" ? "(max-width: 768px) 92vw, 440px" : "(max-width: 1100px) 100vw, 1020px"}
              className="preview-img"
            />
            <span className="zoom-badge">Click to enlarge</span>
          </button>

          <div className="preview-caption">
            <h3>{current.title}</h3>
            <p>{current.caption}</p>
          </div>
        </div>
      </div>

      {zoomed ? (
        <Lightbox
          src={zoomed.src}
          alt={zoomed.title}
          width={zoomed.width}
          height={zoomed.height}
          onClose={() => setZoomed(null)}
        />
      ) : null}
    </section>
  );
}
