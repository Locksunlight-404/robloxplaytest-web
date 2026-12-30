"use client";

import { useState } from "react";
import type { ExchangeCodeDTO } from "@/lib/exchange/types";

export function CodeSteps({ code }: { code: ExchangeCodeDTO }) {
  const [copied, setCopied] = useState<boolean>(false);
  return (
    <>
      <div className="ex-code-banner">
        <strong data-testid="ownership-code">{code.code}</strong>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            void navigator.clipboard?.writeText(code.code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copied ✓" : "Copy Code"}
        </button>
      </div>
      <ol className="ex-code-steps">
        <li>
          Open <strong>{code.gameName}</strong> in Creator Hub and paste the code at the bottom of its
          description.
        </li>
        <li>Save it on Roblox, then come back and tap Verify.</li>
        <li>Delete the code from your description once you are verified.</li>
      </ol>
      <a
        href={`https://create.roblox.com/dashboard/creations/experiences/${code.universeId}/overview`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-secondary btn-sm"
      >
        Open {code.gameName} in Creator Hub ↗
      </a>
      <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
        Works for 20 minutes, in this browser only. Never paste a code that someone else sent you.
      </p>
    </>
  );
}
