"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SITE_NAME } from "@/lib/site";

export function VideoTourButton() {
  const [open, setOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);

    const v = videoRef.current;
    if (v) {
      v.currentTime = 0;
      v.play().catch(() => {});
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      if (v) v.pause();
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-lg"
        onClick={() => setOpen(true)}
        data-testid="tour-video-btn"
      >
        <span aria-hidden="true">▶</span>
        Watch the 1-Min Tour
      </button>

      {open
        ? createPortal(
            <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${SITE_NAME} 1-minute video tour`}>
              <div className="lightbox-backdrop" onClick={() => setOpen(false)} />
              <div className="video-modal-dialog">
                <div className="browser-frame">
                  <div className="browser-bar">
                    <div className="window-dots" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </div>
                    <div className="address-pill">{SITE_NAME} : 60-second narrated tour</div>
                    <button
                      type="button"
                      className="modal-close-inline"
                      onClick={() => setOpen(false)}
                      aria-label="Close video tour"
                      data-testid="tour-video-close"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="video-wrap">
                    <video
                      ref={videoRef}
                      controls
                      playsInline
                      preload="auto"
                      poster="/media/01-dashboard-playing.png"
                    >
                      <source src="/media/00-full-product-tour.mp4" type="video/mp4" />
                      <track
                        kind="captions"
                        src="/media/00-full-product-tour.vtt"
                        srcLang="en"
                        label="English"
                        default
                      />
                    </video>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
