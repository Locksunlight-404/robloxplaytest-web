"use client";

import Image from "next/image";
import { useState } from "react";
import { OVERLAY_SHOTS } from "@/lib/content";
import { isMobileViewport } from "@/lib/viewport";
import { Lightbox } from "./Lightbox";
import { SectionHead } from "./SectionHead";

const W = 1040;
const H = 1480;

export function OverlayShowcase() {
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const shot = OVERLAY_SHOTS[index];

  return (
    <section id="overlay" className="section section-alt">
      <div className="container">
        <SectionHead tag="Mobile stream overlay" title="Crystal clear for viewers on phones">
          Add it to OBS as a transparent browser source, or use the frameless pop-out window. Click any
          state to preview how viewers see it on stream.
        </SectionHead>

        <div className="overlay-split">
          <div className="phone-column">
            <div className="phone-frame">
              <div className="phone-notch" aria-hidden="true" />
              <button
                type="button"
                className="phone-screen phone-screen-btn"
                onClick={() => {
                  if (!isMobileViewport()) setZoomed(true);
                }}
                aria-label={`Enlarge: ${shot.title}`}
              >
                <Image
                  key={shot.src}
                  src={shot.src}
                  alt={shot.title}
                  width={W}
                  height={H}
                  sizes="(max-width: 860px) 90vw, 390px"
                  data-testid="ov-img"
                />
                <span className="zoom-badge">Click to enlarge</span>
              </button>
            </div>
          </div>

          <div className="overlay-state-list" role="tablist" aria-label="Overlay states">
            {OVERLAY_SHOTS.map((s, i) => {
              const active = i === index;
              return (
                <button
                  key={s.src}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`state-card${active ? " active" : ""}`}
                  onClick={() => setIndex(i)}
                  data-testid="ov-tab"
                >
                  <span className="state-card-tag">{s.label}</span>
                  <strong>{s.title}</strong>
                  <p>{s.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {zoomed ? (
        <Lightbox src={shot.src} alt={shot.title} width={W} height={H} onClose={() => setZoomed(false)} />
      ) : null}
    </section>
  );
}
