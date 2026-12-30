"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Brand } from "@/components/Brand";
import type { ExchangeProfileDTO } from "@/lib/exchange/types";

interface ExchangeHeaderProps {
  profile: ExchangeProfileDTO | null;
  loading: boolean;
  onSignIn: () => void;
  onPassword: () => void;
  onSignOut: () => void;
}

export function ExchangeHeader({ profile, loading, onSignIn, onPassword, onSignOut }: ExchangeHeaderProps) {
  return (
    <header className="ex-topbar">
      <div className="container ex-topbar-inner">
        <Link href="/" className="brand-link ex-logo" aria-label="RobloxPlaytest home">
          <Brand subtitle="Peer QA Exchange" />
        </Link>
        {profile ? (
          <AccountMenu profile={profile} onPassword={onPassword} onSignOut={onSignOut} />
        ) : loading ? null : (
          <button
            type="button"
            className="btn btn-primary ex-signin"
            onClick={onSignIn}
            data-testid="exchange-verify-btn"
          >
            Sign In
          </button>
        )}
      </div>
    </header>
  );
}

function AccountMenu({
  profile,
  onPassword,
  onSignOut,
}: {
  profile: ExchangeProfileDTO;
  onPassword: () => void;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState<boolean>(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function choose(action: () => void) {
    setOpen(false);
    triggerRef.current?.focus();
    action();
  }

  const points = profile.qaPoints.toLocaleString("en-GB");

  return (
    <div
      className="ex-account"
      ref={rootRef}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        ref={triggerRef}
        className="ex-account-btn"
        aria-expanded={open}
        aria-controls="ex-account-menu"
        aria-label={`Account @${profile.robloxUsername}, ${points} pts`}
        onClick={() => setOpen((v) => !v)}
        data-testid="account-menu-btn"
      >
        <span>{points} pts</span>
        <span className="ex-avatar" aria-hidden="true">
          {profile.robloxUsername.charAt(0)}
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatarUrl} alt="" onError={(e) => (e.currentTarget.style.display = "none")} />
          ) : null}
        </span>
        <svg className="ex-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div className="ex-account-menu" id="ex-account-menu" hidden={!open}>
        <div className="ex-account-who">
          <strong>@{profile.robloxUsername}</strong>
          {profile.ownerVerified ? (
            <span className="is-verified">Verified Creator ✓</span>
          ) : (
            <span>Not verified. Points are saved in this browser only.</span>
          )}
        </div>
        {profile.ownerVerified ? (
          <button type="button" className="ex-menu-item" onClick={() => choose(onPassword)} data-testid="password-open">
            {profile.hasPassword ? "Change password" : "Create password"}
          </button>
        ) : null}
        <div className="ex-menu-signout">
          <button type="button" className="ex-menu-item" onClick={() => choose(onSignOut)} data-testid="sign-out">
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
