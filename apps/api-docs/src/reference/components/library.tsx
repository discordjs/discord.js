"use client";
import { useReexports } from "../client/preferences";

import { GrainMark } from "../../ui/components/grain-mark";
import { Button } from "../../ui/components/button";
import { DocsLink } from "./docs-link";
import type { LibrarySection, PackageItem, PackageKey } from "../lib/types.ts";

import { useClickAction, pendingProps } from "../../ui/hooks/use-action";
import { createContext, useContext, useEffect, useOptimistic, useState } from "react";
import { Repeat2, Bookmark, BookOpen, Moon, Sun, X } from "lucide-react";
import { SiteNavigation } from "./site-navigation";
import { PackageSearch } from "./package-search";
import { Dialog } from "@base-ui/react/dialog";
import { useNavigate } from "react-router";
import { address, docsRegistry, packageHref } from "../lib/address.ts";

const empty: Record<LibrarySection, PackageItem[]> = { saved: [], recent: [] };
const Library = createContext(empty);
export const useLibrary = () => useContext(Library);
const keyFor = (item: PackageKey) => packageHref(item);
const storageKey = "grain.library.v1";

function readLibrary() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    const valid = (list: PackageItem[]) =>
      list.filter(
        (item) =>
          item && address(item.name, item.version, item.ecosystem) && typeof item.description === "string",
      );
    return { saved: valid(data.saved), recent: valid(data.recent) };
  } catch {
    return empty;
  }
}
function save(item: PackageItem, section: LibrarySection, toggle = false) {
  const data = readLibrary();
  const other = data[section].filter((row) => keyFor(row) !== keyFor(item));
  const next = toggle && other.length < data[section].length ? other : [item, ...other];
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ ...data, [section]: section === "recent" ? next.slice(0, 60) : next }),
    );
    window.dispatchEvent(new Event("grain-library"));
  } catch {
    window.dispatchEvent(new Event("grain-storage-error"));
  }
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [library, setLibrary] = useState(empty);
  const [error, setError] = useState(false);
  useEffect(() => {
    const refresh = () => {
      setLibrary(readLibrary());
      setError(false);
    };
    const failed = () => setError(true);
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("grain-library", refresh);
    window.addEventListener("grain-storage-error", failed);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("grain-library", refresh);
      window.removeEventListener("grain-storage-error", failed);
    };
  }, []);
  return (
    <Library.Provider value={library}>
      {children}
      {error && (
        <div role="alert" className="storage-error">
          Enable browser storage to save packages.<button onClick={() => setError(false)}>Dismiss</button>
        </div>
      )}
    </Library.Provider>
  );
}

export function SavePackage({ item }: { item: PackageItem }) {
  const confirmed = useLibrary().saved.some((p) => keyFor(p) === keyFor(item));
  const [saved, showSaved] = useOptimistic(confirmed);
  const click = useClickAction(() => {
    showSaved(!saved);
    save(item, "saved", true);
  });
  const label = (saved ? "Remove bookmark for " : "Bookmark ") + item.name + "@" + item.version;
  return (
    <button
      type="button"
      className="save-package"
      title={label}
      aria-label={label}
      aria-pressed={saved}
      onClick={click.onClick}
      {...pendingProps(click.pending)}
    >
      <Bookmark aria-hidden="true" fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

export function Remember({ item }: { item: PackageItem }) {
  const { ecosystem, name, version, description } = item;
  useEffect(() => {
    save({ ecosystem, name, version, description }, "recent");
  }, [ecosystem, name, version, description]);
  return null;
}

export function SiteHeader({ pathname, showReexports: initial, brand, primary, navigation, search }: { pathname: string; showReexports: boolean; brand?:React.ReactNode; primary?:React.ReactNode; navigation?:React.ReactNode;search?:React.ReactNode }) {
  const push = useNavigate();
  const { recent } = useLibrary();
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);
  const inDocs = docsRegistry(pathname);
  const showReexports = useReexports(initial);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.isComposing || document.querySelector('[role="dialog"]:not([data-closed])')) return;
      const global = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (
        !global &&
        (event.key !== "/" ||
          (event.target instanceof Element && event.target.closest("input,textarea,[contenteditable]")))
      )
        return;
      event.preventDefault();
      if (global && inDocs) {
        document.querySelector<HTMLButtonElement>(".quick-search")?.click();
        return;
      }
      const field = global
        ? document.querySelector<HTMLInputElement>("#search")
        : document.querySelector<HTMLInputElement>('.symbol-rail input[name="q"], #search');
      if (!global && inDocs && field && !field.offsetWidth)
        document.querySelector<HTMLButtonElement>(".mobile-export-trigger")?.click();
      else if (field && pathname !== "/history" && pathname !== "/bookmarks") {
        field.focus();
        field.select();
      } else push(brand?"/explore#search":"/#search");
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [inDocs, pathname, push]);
  function theme() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setDark(!dark);
    try {
      localStorage.setItem("grain.theme", next);
    } catch {}
  }
  return (
    <header className={"site-header" + (inDocs ? " docs-header" : "")}>
      <div className="header-inner">
        <DocsLink href="/" className="wordmark">
          {brand??<><GrainMark />Graindoc</>}
        </DocsLink>
        {primary}
        {inDocs && (search??<PackageSearch registry={inDocs} recent={recent} />)}
        {navigation??<SiteNavigation pathname={pathname} />}
        <div className="header-tools">
          {inDocs && (
            <button
              type="button"
              className="reexports-toggle"
              role="switch"
              aria-label="Re-exports"
              aria-checked={showReexports}
              title="Include re-exports from dependencies"
              onClick={() => {

                document.cookie = "grain.reexports=" + (showReexports ? "0" : "1") +
                  "; Path=/; SameSite=Lax; Max-Age=31536000";
                window.dispatchEvent(new Event("grain-preferences"));
                const url = new URL(location.href);
                if (url.searchParams.get("kind") === "re-export") url.searchParams.delete("kind");
                url.searchParams.delete("page");
                push(url.pathname + url.search + url.hash, { replace: true });
              }}
            >
              <Repeat2 aria-hidden="true" />
              <span>Re-exports</span>
              <i aria-hidden="true" />
            </button>
          )}
          {!brand && <Dialog.Root key={pathname}>
            <Dialog.Trigger className="guide-button" aria-label="How it works">
              <BookOpen aria-hidden="true" />
              <span>How it works</span>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="drawer-backdrop" />
              <Dialog.Popup className="guide">
                <div className="drawer-heading">
                  <Dialog.Title>Using Graindoc</Dialog.Title>
                  <Dialog.Close className="icon-button" aria-label="Close guide">
                    <X aria-hidden="true" />
                  </Dialog.Close>
                </div>
                <Dialog.Description>
                  Graindoc reads TypeScript declarations published to npm.
                </Dialog.Description>
                <h3>Search npm</h3>
                <p>
                  Search by keyword or open a specific release with a name like{" "}
                  <DocsLink href="/npm/zod/4.1.12">zod@4.1.12</DocsLink>.
                </p>
                <h3>Follow a type</h3>
                <p>
                  Press <kbd>/</kbd> to find a symbol. Hover or focus a dotted type link to preview its
                  declaration, then follow the link to read the full reference. Graindoc generates docs on
                  demand, so a new release can take a moment. Packages without a supported API artifact may
                  only have registry details.
                </p>
                <h3>Pick up where you left off</h3>
                <p>
                  Bookmarks and recently opened releases stay in this browser. Press <kbd>⌘ K</kbd> or{" "}
                  <kbd>Ctrl K</kbd> to search from anywhere.
                </p>
                <small>
                  <a href="https://github.com/microsoft/vscode-codicons">VS Code Codicons</a> by Microsoft ·{" "}
                  <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
                </small>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>}
          <button
            type="button"
            className="theme-toggle"
            onClick={theme}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </div>
    </header>
  );
}

export function ClearHistory() {
  return (
    <Button
      variant="outline"
      action={() => {
        try {
          localStorage.setItem(storageKey, JSON.stringify({ ...readLibrary(), recent: [] }));
          window.dispatchEvent(new Event("grain-library"));
        } catch {
          window.dispatchEvent(new Event("grain-storage-error"));
        }
      }}
    >
      Clear history
    </Button>
  );
}
