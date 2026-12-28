import { FAQ } from "@/lib/content";
import { SectionHead } from "./SectionHead";

export function Faq() {
  return (
    <section id="faq" className="section">
      <div className="container narrow">
        <SectionHead tag="FAQ" title="Common questions" />
        <div className="faq-list">
          {FAQ.map((item, i) => (
            <details key={item.q} className="faq-item" open={i === 0}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
