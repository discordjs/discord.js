"use client";

import { Badge } from "../ui/components/badge";
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

export function DocSection({
  id,
  title,
  className = "",
  tools,
  count,
  children,
}: {
  id?: string;
  title: React.ReactNode;
  className?: string;
  tools?: React.ReactNode;
  count?: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const uid = useId();
  const heading = (
    <h3 id={id ?? uid} data-anchor={typeof title === "string" ? title : undefined}>
      <button
        type="button"
        className="section-toggle"
        aria-expanded={open}
        aria-controls={uid + "-content"}
        onClick={() => setOpen((value) => !value)}
      >
        {title}
        {count !== undefined && <Badge variant="count">{count}</Badge>}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
    </h3>
  );
  return (
    <section className={"detail-section " + className} data-expanded={open}>
      {tools ? (
        <div className="signature-heading">
          {heading}
          {tools}
        </div>
      ) : (
        heading
      )}
      <div id={uid + "-content"} className="section-panel" inert={!open}>
        <div>{children}</div>
      </div>
    </section>
  );
}
