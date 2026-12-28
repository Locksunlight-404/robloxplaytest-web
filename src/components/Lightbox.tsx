"use client";

import Image from "next/image";
import { useEffect } from "react";
import { createPortal } from "react-dom";

type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
  onClose: () => void;
};

export function Lightbox({ src, alt, width, height, onClose }: Props) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={alt}>
      <div className="lightbox-backdrop" onClick={onClose} />
      <div className="lightbox-dialog">
        <button type="button" className="lightbox-close" onClick={onClose} aria-label="Close preview">
          ✕
        </button>
        <Image src={src} alt={alt} width={width} height={height} sizes="94vw" className="lightbox-img" />
        <div className="lightbox-caption">{alt}</div>
      </div>
    </div>,
    document.body,
  );
}
