import { HOW_IT_WORKS } from "@/lib/content";
import { SectionHead } from "./SectionHead";

export function HowItWorks() {
  return (
    <section className="section">
      <div className="container">
        <SectionHead tag="How it works" title="Three steps to effortless playtest streams">
          No spreadsheets, no scrolling back through hundreds of comments, and no AFK viewers holding up
          the line.
        </SectionHead>
        <div className="card-grid cols-3">
          {HOW_IT_WORKS.map((step, i) => (
            <article key={step.title} className="card">
              <span className="step-num">{String(i + 1).padStart(2, "0")}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
