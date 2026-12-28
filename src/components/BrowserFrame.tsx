import type { ReactNode } from "react";

type Props = {
  address: string;
  chip: string;
  chipTone?: "green" | "cyan";
  className?: string;
  children: ReactNode;
};

export function BrowserFrame({ address, chip, chipTone = "green", className = "", children }: Props) {
  return (
    <div className={`browser-frame ${className}`}>
      <div className="browser-bar">
        <div className="window-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="address-pill">{address}</div>
        <span className={`live-chip chip-${chipTone}`}>{chip}</span>
      </div>
      <div className="video-wrap">{children}</div>
    </div>
  );
}
