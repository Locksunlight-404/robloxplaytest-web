import { FEATURES, GIFT_BUMP_HIGHLIGHTS } from "@/lib/content";
import { SectionHead } from "./SectionHead";

export function Features() {
  return (
    <section id="features" className="section section-alt">
      <div className="container">
        <SectionHead tag="Features" title="Everything you need to run a smooth Roblox queue">
          Designed for fast-moving TikTok LIVE streams where most viewers watch on their phones.
        </SectionHead>

        <article className="gift-spotlight" aria-labelledby="gift-bumping-heading">
          <div className="gift-spotlight-head">
            <div className="gift-spotlight-icon" aria-hidden="true">
              🎁
            </div>
            <div className="gift-spotlight-copy">
              <div className="gift-spotlight-badges">
                <span className="gift-pill gift-pill-new">New in v1.0.3</span>
                <span className="gift-pill gift-pill-opt">Optional in Setup Wizard &amp; Settings</span>
              </div>
              <h3 id="gift-bumping-heading">TikTok Gift Weight Queue Bumping</h3>
              <p>
                Reward supporters automatically without losing track of the line, or keep your queue strictly
                first-come, first-served with a single toggle.
              </p>
            </div>
          </div>

          <div className="gift-spotlight-grid">
            {GIFT_BUMP_HIGHLIGHTS.map((item) => (
              <div key={item.title} className="gift-point">
                <h4>{item.title}</h4>
                <p>{item.body}</p>
              </div>
            ))}
          </div>
        </article>

        <div className="card-grid cols-3">
          {FEATURES.map((f) => (
            <article key={f.title} className="card">
              <div className={`feature-icon icon-${f.tone}`} aria-hidden="true">
                {f.icon}
              </div>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
