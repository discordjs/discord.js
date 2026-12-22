"use client";
import { useNavigate } from "react-router";
import { DocsLink } from "./docs-link";

import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, Clock3, Search, X } from "lucide-react";
import { useRef, useState } from "react";
import { SearchShortcut } from "./search-shortcut";

import { packageHref, registries, type Registry } from "../lib/address.ts";
import { usePackageSearch } from "./use-package-search";
import { specifier } from "../lib/search.ts";
import type { PackageItem, PackageKey } from "../lib/types.ts";
import { PackageMark } from "./package-mark";

export function PackageSearch({ recent, registry }: { recent: PackageItem[]; registry: Registry }) {
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="quick-search" aria-keyshortcuts="Meta+K Control+K">
        <Search aria-hidden="true" />
        <span>
          Search<span className="search-qualifier"> {registries[registry]} packages</span>…
        </span>
        <SearchShortcut />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="drawer-backdrop" />
        <Dialog.Popup className="package-search" initialFocus={field}>
          <Dialog.Title className="visually-hidden">Search packages</Dialog.Title>
          <SearchResults
            close={() => setOpen(false)}
            initialRegistry={registry}
            recent={recent}
            field={field}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SearchResults({
  close,
  recent,
  initialRegistry,
  field,
}: {
  close: () => void;
  recent: PackageItem[];
  initialRegistry: Registry;
  field: React.RefObject<HTMLInputElement | null>;
}) {
  const push = useNavigate();
  const registry = initialRegistry;
  const label = registries[registry];
  const [value, setValue] = useState("");
  const query = value.trim();
  const target = specifier(query, registry);
  const explicit = target && (query.lastIndexOf("@") > 0 || query.includes("=="));
  const lookup = explicit ? "" : query;
  const result = usePackageSearch(lookup, registry, !!query);
  const waiting = result.loading;
  const items: PackageKey[] = !query
    ? recent.filter((p) => (p.ecosystem ?? "npm") === registry).slice(0, 5)
    : explicit
      ? [target]
      : waiting
        ? []
        : result.items.slice(0, 7);
  const match = target && items.find((item) => item.name === target.name);
  return (
    <div
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
        event.preventDefault();
        if (waiting) return;
        const options = [...event.currentTarget.querySelectorAll<HTMLElement>("input:not([type=hidden]), a")];
        const current = options.indexOf(document.activeElement as HTMLElement);
        options[(current + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length].focus();
      }}
    >
      <form
        role="search"
        action={() => {
          if (!query) return;
          close();
          if (target && (explicit || registry !== "npm" || match || (!waiting && result.failed))) {
            push(packageHref(explicit ? target : (match ?? target)));
          } else push("/?" + new URLSearchParams({ registry, q: query }));
        }}
      >
        {registry !== "npm" && <input type="hidden" name="registry" value={registry} />}
        <Search aria-hidden="true" />
        <input
          ref={field}
          type="text"
          inputMode="search"
          name={explicit ? "package" : "q"}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={343}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={"Search " + label + " packages…"}
          aria-label={"Search " + label + " packages"}
        />
        <Dialog.Close type="button" aria-label="Close search">
          <X />
        </Dialog.Close>
      </form>
      <div className="search-options">
        {!query && items.length > 0 && (
          <h3>
            <Clock3 />
            Recently viewed
          </h3>
        )}
        <div role="status">
          {waiting
            ? "Searching " + label + "…"
            : lookup && result.failed
              ? "Registry search unavailable."
              : lookup && !items.length
                ? "No matches found."
                : ""}
        </div>
        {items.map((item) => (
          <DocsLink onClick={close} key={item.name + "@" + item.version} href={packageHref(item)}>
            <PackageMark name={item.name} ecosystem={registry} />
            <span>{item.name}</span>
            <small>{item.version}</small>
          </DocsLink>
        ))}
        {target && !waiting && !match && (
          <DocsLink onClick={close} href={packageHref(target)}>
            Open {query} directly <ArrowRight />
          </DocsLink>
        )}
        {!explicit && (
          <DocsLink
            onClick={close}
            className="all-results"
            href={"/?" + new URLSearchParams({ registry, q: query })}
          >
            {query ? "View all search results" : "Explore packages"}
            <ArrowRight />
          </DocsLink>
        )}
      </div>
    </div>
  );
}
