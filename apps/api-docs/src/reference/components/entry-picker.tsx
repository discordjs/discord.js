"use client";

import { useMemo, useState } from "react";
import { ChevronDown, GitBranch } from "lucide-react";
import type { EntryPoint } from "@graindoc/model";
import type { PackageKey } from "../lib/types.ts";
import { packageHref } from "../lib/address.ts";
import { unpackEntries, type EntryTable } from "../lib/exports.ts";
import { DocsLink } from "./docs-link";

function entryLabel(point?: EntryPoint) {
  const name = !point || point.path === "." ? "Root export" : point.path;
  return point?.conditions?.length ? name + " (" + point.conditions.join(", ") + ")" : name;
}

// Keep the closed picker constant-size even for packages with thousands of exports.
export function EntryPicker({
  id,
  points,
  current,
}: {
  id: PackageKey;
  points: EntryTable;
  current?: EntryPoint;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(80);
  const label = entryLabel(current);
  const term = filter.trim().toLowerCase();
  const entries = useMemo(() => (open ? unpackEntries(points) : []), [open, points]);
  const matches = term ? entries.filter((point) => entryLabel(point).toLowerCase().includes(term)) : entries;
  return (
    <details className="entry-points" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="secondary-button" aria-label={"Entry point: " + label} title={label}>
        <GitBranch aria-hidden="true" />
        <span>
          {label === "Root export" ? (
            <>
              Root<span className="root-suffix"> export</span>
            </>
          ) : (
            label
          )}
        </span>
        <ChevronDown aria-hidden="true" />
      </summary>
      {open && (
        <ul>
          {entries.length > 80 && (
            <li>
              <input
                type="search"
                aria-label="Filter entry points"
                placeholder="Filter entry points…"
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setLimit(80);
                }}
              />
            </li>
          )}
          {matches.slice(0, limit).map((point) => {
            const href = packageHref(id, { entryPoint: point });
            return (
              <li key={href}>
                <DocsLink href={href}>{entryLabel(point)}</DocsLink>
              </li>
            );
          })}
          {!matches.length && <li role="status">No matching entry points</li>}
          {matches.length > limit && (
            <li>
              <button className="secondary-button" type="button" onClick={() => setLimit(limit + 80)}>
                Show more ({matches.length - limit} remaining)
              </button>
            </li>
          )}
        </ul>
      )}
    </details>
  );
}
