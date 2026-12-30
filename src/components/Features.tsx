import { FEATURES, type FeatureIconKey } from "@/lib/content";
import {
  GiftIcon,
  MessageSquareIcon,
  PauseCircleIcon,
  SearchIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  TimerIcon,
} from "./Icons";
import { SectionHead } from "./SectionHead";

function FeatureSvg({ kind }: { kind: FeatureIconKey }) {
  switch (kind) {
    case "search":
      return <SearchIcon size={18} />;
    case "shield":
      return <ShieldCheckIcon size={18} />;
    case "timer":
      return <TimerIcon size={18} />;
    case "phone":
      return <SmartphoneIcon size={18} />;
    case "pause":
      return <PauseCircleIcon size={18} />;
    case "chat":
      return <MessageSquareIcon size={18} />;
  }
}

export function Features() {
  return (
    <section id="features" className="section">
      <div className="container">
        <SectionHead tag="Features" title="Built for fast, chaotic TikTok streams">
          Everything needed to keep viewer games moving without tabbing out to Notepad.
        </SectionHead>

        {/* Compact, crisp optional Gift Bumping callout (no nested card wall) */}
        <div className="gift-bar">
          <div className="gift-bar-lead">
            <span className="gift-bar-icon" aria-hidden="true">
              <GiftIcon size={19} />
            </span>
            <div>
              <div className="gift-bar-kicker">Optional streamer setting</div>
              <h3>Let TikTok gifts bump games up the line</h3>
            </div>
          </div>
          <p className="gift-bar-desc">
            Keep your queue strictly first-come, first-served, or toggle gift priority on anytime. Heavier
            gifts automatically sort higher, gifts sent before <code>!play</code> are credited automatically,
            and every gift shows in your Gift Bumps panel and live overlay.
          </p>
        </div>

        {/* Hairline 3x2 feature grid */}
        <div className="feature-matrix">
          {FEATURES.map((f) => (
            <article key={f.title} className="feature-cell">
              <span className="feature-svg-badge" aria-hidden="true">
                <FeatureSvg kind={f.icon} />
              </span>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
