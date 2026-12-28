"use client";

import Image from "next/image";
import { useState } from "react";
import { DASHBOARD_SHOTS } from "@/lib/content";
import { isMobileViewport } from "@/lib/viewport";
import { Lightbox } from "./Lightbox";
import { SectionHead } from "./SectionHead";

const W = 2880;
const H = 1800;

export function DashboardShowcase() {
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const shot = DASHBOARD_SHOTS[index];

  return (
    <section id="dashboard" className="section">
      <div className="container">
        <SectionHead tag="Streamer dashboard" title="A control center built for one-click speed">
          Switch between views below to see how each part of your playtest stream works.
        </SectionHead>

        <div className="interactive-panel">
          <div className="tab-bar" role="tablist" aria-label="Dashboard screens">
            {DASHBOARD_SHOTS.map((s, i) => (
              <button
                key={s.src}
                type="button"
                role="tab"
                aria-selected={i === index}
                className={`tab-btn${i === index ? " active" : ""}`}
                onClick={() => setIndex(i)}
                data-testid="dash-tab"
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="preview-card">
            <button
              type="button"
              className="zoom-btn"
              onClick={() => {
                if (!isMobileViewport()) setZoomed(true);
              }}
              aria-label={`Enlarge: ${shot.title}`}
              data-testid="dash-zoom"
            >
              <Image
                key={shot.src}
                src={shot.src}
                alt={shot.title}
                width={W}
                height={H}
                sizes="(max-width: 1100px) 100vw, 1040px"
                data-testid="dash-img"
              />
              <span className="zoom-badge">Click to enlarge</span>
            </button>
            <div className="preview-meta">
              <h3>{shot.title}</h3>
              <p>{shot.description}</p>
            </div>
          </div>
        </div>
      </div>

      {zoomed ? (
        <Lightbox src={shot.src} alt={shot.title} width={W} height={H} onClose={() => setZoomed(false)} />
      ) : null}
    </section>
  );
}
