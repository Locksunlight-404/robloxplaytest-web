import { FEATURES } from "@/lib/content";
import { SectionHead } from "./SectionHead";

export function Features() {
  return (
    <section id="features" className="section">
      <div className="container stream-split">
        <SectionHead title="Built for busy chats">Everything keeps moving while you stay in the game.</SectionHead>
        <dl className="stream-features">
          {FEATURES.map((f) => (
            <div key={f.title}>
              <dt>{f.title}</dt>
              <dd>{f.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
