import { FAQ } from "@/lib/content";
import { SectionHead } from "./SectionHead";

export function Faq() {
  return (
    <section id="faq" className="section">
      <div className="container narrow">
        <SectionHead tag="FAQ" title="Common questions">
          Quick answers about the Web App, Windows installer, TikTok gifts, and OBS setup.
        </SectionHead>
        <div className="faq-list">
          {FAQ.map((item) => (
            <details key={item.q} className="faq-item">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
