"use client";
import { ScrollList } from "./scroll-list";
import { DocSection } from "../../docs-ui/index";
import { DocsLink } from "./docs-link";

import { useDeferredValue, useMemo, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import type { crateImplementations } from "../lib/implementations.ts";

const filterThreshold = 8;

export function Implementations({ rows }: { rows: ReturnType<typeof crateImplementations> }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const groups = useMemo(() => [...new Set(rows.map((row) => row.group))], [rows]);
  const term = useDeferredValue(query.trim().toLowerCase());
  const results = useMemo(
    () => rows.filter((row) => (!group || row.group === group) && row.signature.toLowerCase().includes(term)),
    [rows, term, group],
  );
  return (
    <DocSection className="implementations" id="implementations" title="Implementations" count={rows.length}>
      {(rows.length > filterThreshold || groups.length > 1) && (
        <div className="impl-tools">
          <label>
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="Filter implementations"
              placeholder="Filter…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </label>
          {groups.length > 1 && (
            <select
              aria-label="Implementation kind"
              value={group}
              onChange={(event) => {
                setGroup(event.target.value);
              }}
            >
              <option value="">All kinds</option>
              {groups.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          )}
        </div>
      )}
      <span className="visually-hidden" role="status">
        {results.length} implementations found
      </span>
      {results.length ? (
        <ScrollList items={results} label="Implementations" key={group + ":" + term}>
          {(row) => (
            <DocsLink href={row.href} title={row.signature}>
              <code>{row.text}</code>
              {row.group !== "Direct" && <span>{row.group}</span>}
              <ChevronRight size={15} aria-hidden="true" />
              <span className="visually-hidden">{row.signature}</span>
            </DocsLink>
          )}
        </ScrollList>
      ) : (
        <p>No matching implementations in this crate.</p>
      )}
    </DocSection>
  );
}
