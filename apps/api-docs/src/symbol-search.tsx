import { createContext, lazy, Suspense, useState } from "react";
import { Search } from "lucide-react";
import { SearchShortcut } from "@graindoc/reference/components/search-shortcut";
import type { Release } from "@graindoc/reference/lib/types";
const SearchDialog = lazy(() => import("./search-dialog"));
export const SearchSource = createContext<(release?: Release) => void>(() => {});
export function SymbolSearch({ release }: { release?: Release }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Search API reference"
        aria-keyshortcuts="Meta+K Control+K"
        className="quick-search"
        onClick={() => {
          setOpen(true);
        }}
      >
        <Search />
        <span>Search API reference…</span>
        <SearchShortcut />
      </button>
      {open && (
        <Suspense fallback={null}>
          <SearchDialog {...{ release, open, setOpen }} />
        </Suspense>
      )}
    </>
  );
}
