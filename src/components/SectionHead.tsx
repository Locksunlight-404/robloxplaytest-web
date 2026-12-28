import type { ReactNode } from "react";

export function SectionHead({ tag, title, children }: { tag: string; title: string; children?: ReactNode }) {
  return (
    <div className="section-head">
      <span className="section-tag">{tag}</span>
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
    </div>
  );
}
