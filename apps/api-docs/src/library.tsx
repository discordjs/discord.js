import { useEffect, useRef, useState } from "react";
import { SavePackage, useLibrary } from "@graindoc/reference/components/library";
import { DocsLink } from "@graindoc/reference/components/docs-link";
import { packageHref } from "@graindoc/reference/lib/address";
import { isDiscordPackage } from "./catalog";

export function Library({ section }: { section: "recent" | "saved" }) {
  const entries = useLibrary()[section];
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function focus(event: KeyboardEvent) {
      if (event.isComposing) return;
      if (event.key !== "/" && !((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) return;
      event.stopPropagation();
      if (event.target === input.current && event.key === "/") return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", focus, true);
    return () => document.removeEventListener("keydown", focus, true);
  }, []);
  const items = entries.filter(
    ({ name, version }) =>
      (section === "recent" || isDiscordPackage(name)) &&
      (name + "@" + version).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <main id="main" className="release-library">
      <h1>{section === "recent" ? "History" : "Bookmarks"}</h1>
      <input
        ref={input}
        type="search"
        aria-label="Filter releases"
        placeholder="Filter releases…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul>
        {items.map((item) => (
          <li key={packageHref(item)}>
            <DocsLink className="open-docs" href={packageHref(item)}>
              {item.name} <code>{item.version}</code>
            </DocsLink>
            {isDiscordPackage(item.name) && <SavePackage item={item} />}
          </li>
        ))}
      </ul>
      {!items.length && (
        <p role="status">
          {query
            ? "No matching releases."
            : section === "saved"
              ? "Bookmark a release to see it here."
              : "Recently viewed releases will appear here."}
        </p>
      )}
    </main>
  );
}
