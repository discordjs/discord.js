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
      if (event.key !== "/" && !((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k"))
        return;
      event.stopPropagation();
      if (event.target === input.current && event.key === "/") return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", focus, true);
    return () => document.removeEventListener("keydown", focus, true);
  }, []);
  const filter = query.trim().toLowerCase();
  const items = entries.filter(
    ({ name, version }) =>
      (section === "recent" || isDiscordPackage(name)) &&
      (name + "@" + version).toLowerCase().includes(filter),
  );
  return (
    <main id="main" className="mx-auto my-12 max-w-2xl px-4 text-sm">
      <h1 className="text-xl">{section === "recent" ? "History" : "Bookmarks"}</h1>
      <input
        className="my-4 w-full rounded-(--radius) border border-border px-3 py-2"
        ref={input}
        type="search"
        aria-label="Filter releases"
        placeholder="Filter releases…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul>
        {items.map((item) => (
          <li className="flex items-center border-b border-border" key={packageHref(item)}>
            <DocsLink className="open-docs min-w-0 flex-1 py-3 wrap-anywhere" href={packageHref(item)}>
              {item.name} <code className="ml-1.5 text-muted-foreground">{item.version}</code>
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
