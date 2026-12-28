"use client";

import Image from "next/image";
import { useState } from "react";
import { isMobileViewport } from "@/lib/viewport";
import { Lightbox } from "./Lightbox";
import { SectionHead } from "./SectionHead";

type PainExample = {
  id: string;
  tab: string;
  badge: string;
  title: string;
  description: string;
  src: string;
  width: number;
  height: number;
  bullets: string[];
};

const BEFORE_EXAMPLES: PainExample[] = [
  {
    id: "typing",
    tab: "No more typing games",
    badge: "Pain point 01",
    title: "Overflowing Notepad lists & manual Roblox search",
    description:
      "Typing every request into Notepad collides with your stream labels, and searching Roblox by hand forces you to dig through dozens of unrelated games and catalog items while chat waits.",
    src: "/media/before-notepad-search.png",
    width: 666,
    height: 875,
    bullets: [
      "Manually typing every viewer request into Notepad",
      "Text overflowing across your stream layout",
      "Alt-tabbing to search Roblox by hand for each game",
    ],
  },
  {
    id: "spam",
    tab: "No more chat spam",
    badge: "Pain point 02",
    title: "Viewers spamming 7 times in a row just to be seen",
    description:
      "When viewers cannot see if they are in line, they flood chat with the same request over and over, moderators ask to kick them, and newcomers keep asking \"How to que?\".",
    src: "/media/before-chat-spam.png",
    width: 315,
    height: 998,
    bullets: [
      "Same viewer repeating their game 7 times in a row",
      "Real chat drowned out by request spam",
      "New viewers confused about how to join the queue",
    ],
  },
  {
    id: "tiny",
    tab: "Unreadable on phones",
    badge: "Pain point 03",
    title: "Tiny Notepad queues & wrong game matches",
    description:
      "A cramped desktop Notepad window is unreadable on a phone screen, and without creator or URL matching, streamers hit the classic \"There are like 5 other games with the same name\" problem.",
    src: "/media/before-tiny-notepad.png",
    width: 600,
    height: 1250,
    bullets: [
      "Microscopic Notepad font nobody on mobile can read",
      "Five different Roblox games sharing the same name",
      "No way to verify if the viewer is still watching",
    ],
  },
];

const AFTER_IMAGE = {
  src: "/media/after-clean-stream-v2.png",
  alt: "Clean vertical TikTok LIVE stream layout using the RobloxPlaytest overlay",
  width: 1680,
  height: 2200,
};

const AFTER_BULLETS = [
  "Viewers type !play once; duplicates are blocked automatically",
  "Official Roblox icons, creator names, and one-click Player launch",
  "Mobile-first overlay with auto-scroll and clear !play instructions",
];

export function PainPoints() {
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState<{ src: string; alt: string; width: number; height: number } | null>(
    null,
  );
  const current = BEFORE_EXAMPLES[index];

  return (
    <section id="pain-points" className="section section-alt">
      <div className="container">
        <SectionHead
          tag="Before & after"
          title="No more typing games. No more chat spam."
        >
          Real examples from Roblox playtest streams without a queue tool (usernames hidden), compared with
          how clean your stream looks with RobloxPlaytest.
        </SectionHead>

        <div className="compare-grid">
          {/* BEFORE COLUMN */}
          <div className="compare-card compare-before">
            <div className="compare-header">
              <span className="compare-pill pill-before">Before · Real stream pain points</span>
              <div className="compare-tabs" role="tablist" aria-label="Stream pain point examples">
                {BEFORE_EXAMPLES.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    className={`compare-tab${i === index ? " active" : ""}`}
                    onClick={() => setIndex(i)}
                    data-testid="pain-tab"
                  >
                    {item.tab}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="compare-media-btn"
              onClick={() => {
                if (!isMobileViewport()) {
                  setZoomed({
                    src: current.src,
                    alt: current.title,
                    width: current.width,
                    height: current.height,
                  });
                }
              }}
              aria-label={`Enlarge: ${current.title}`}
            >
              <Image
                key={current.src}
                src={current.src}
                alt={current.title}
                width={current.width}
                height={current.height}
                sizes="(max-width: 960px) 92vw, 480px"
                className="compare-img"
                data-testid="pain-img"
              />
              <span className="zoom-badge">Click to enlarge</span>
            </button>

            <div className="compare-body">
              <span className="compare-subtag subtag-before">{current.badge}</span>
              <h3>{current.title}</h3>
              <p>{current.description}</p>
              <ul className="compare-list list-before">
                {current.bullets.map((b) => (
                  <li key={b}>
                    <span className="mark" aria-hidden="true">
                      ✕
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* AFTER COLUMN */}
          <div className="compare-card compare-after">
            <div className="compare-header">
              <span className="compare-pill pill-after">After · With RobloxPlaytest</span>
              <span className="compare-status">Clean mobile-ready layout</span>
            </div>

            <button
              type="button"
              className="compare-media-btn"
              onClick={() => {
                if (!isMobileViewport()) setZoomed(AFTER_IMAGE);
              }}
              aria-label={`Enlarge: ${AFTER_IMAGE.alt}`}
            >
              <Image
                src={AFTER_IMAGE.src}
                alt={AFTER_IMAGE.alt}
                width={AFTER_IMAGE.width}
                height={AFTER_IMAGE.height}
                sizes="(max-width: 960px) 92vw, 480px"
                className="compare-img"
              />
              <span className="zoom-badge">Click to enlarge</span>
            </button>

            <div className="compare-body">
              <span className="compare-subtag subtag-after">What your stream looks like</span>
              <h3>Readable on every phone, zero manual work</h3>
              <p>
                Gameplay stays clean on top while your live queue sits neatly below with official Roblox
                artwork, playtime tracking, instant <code>!here</code> confirmation, and clear join
                instructions.
              </p>
              <ul className="compare-list list-after">
                {AFTER_BULLETS.map((b) => (
                  <li key={b}>
                    <span className="mark" aria-hidden="true">
                      ✓
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          </div>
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
