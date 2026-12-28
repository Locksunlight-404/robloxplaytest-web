"use client";

import Image from "next/image";
import { useState } from "react";
import { isMobileViewport } from "@/lib/viewport";
import { BrowserFrame } from "./BrowserFrame";
import { Lightbox } from "./Lightbox";
import { SectionHead } from "./SectionHead";

type SyncShot = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

const DASH_SHOT: SyncShot = {
  src: "/media/02-dashboard-waiting-here.png",
  alt: "Streamer dashboard counting down !here check-in",
  width: 2880,
  height: 1800,
};

const OV_SHOT: SyncShot = {
  src: "/media/06-overlay-waiting-here.png",
  alt: "Mobile stream overlay synced to the same !here countdown",
  width: 1040,
  height: 1480,
};

export function SyncShowcase() {
  const [zoomed, setZoomed] = useState<SyncShot | null>(null);

  return (
    <section id="sync" className="section">
      <div className="container">
        <SectionHead tag="Real-time sync" title="One click updates your dashboard and overlay together">
          No refreshing. Every chat command, countdown tick, URL upgrade, and pause note appears instantly
          across your dashboard and OBS overlay.
        </SectionHead>

        <div className="sync-grid">
          <BrowserFrame address="localhost:3847 : Streamer Dashboard" chip="CONTROL CENTER" chipTone="cyan">
            <button
              type="button"
              className="zoom-btn"
              onClick={() => {
                if (!isMobileViewport()) setZoomed(DASH_SHOT);
              }}
              aria-label={`Enlarge: ${DASH_SHOT.alt}`}
            >
              <Image
                src={DASH_SHOT.src}
                alt={DASH_SHOT.alt}
                width={DASH_SHOT.width}
                height={DASH_SHOT.height}
                sizes="(max-width: 960px) 100vw, 760px"
              />
              <span className="zoom-badge">Click to enlarge</span>
            </button>
          </BrowserFrame>

          <BrowserFrame address="localhost:3847/overlay : OBS Overlay" chip="SYNCED LIVE" chipTone="green">
            <button
              type="button"
              className="zoom-btn"
              onClick={() => {
                if (!isMobileViewport()) setZoomed(OV_SHOT);
              }}
              aria-label={`Enlarge: ${OV_SHOT.alt}`}
            >
              <Image
                src={OV_SHOT.src}
                alt={OV_SHOT.alt}
                width={OV_SHOT.width}
                height={OV_SHOT.height}
                sizes="(max-width: 960px) 90vw, 340px"
              />
              <span className="zoom-badge">Click to enlarge</span>
            </button>
          </BrowserFrame>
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
