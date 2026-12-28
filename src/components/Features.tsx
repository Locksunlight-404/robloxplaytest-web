import { FEATURES } from "@/lib/content";
import { SectionHead } from "./SectionHead";

export function Features() {
  return (
    <section id="features" className="section section-alt">
      <div className="container">
        <SectionHead tag="Features" title="Everything you need to run a smooth Roblox queue">
          Designed for fast-moving TikTok LIVE streams where most viewers watch on their phones.
        </SectionHead>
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
