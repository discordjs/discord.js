"use client";
import { useCopy } from "../../ui/hooks/use-copy";
import { useOptimisticChoice } from "../../ui/hooks/use-action";
import { Button } from "../../ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "../../ui/components/toggle-group";

import { usePendingLink } from "./docs-link";
import { useNavigate } from "react-router";
import { DocsLink } from "./docs-link";
import type { EntryPoint } from "@graindoc/model";
import type { PackageKey, NavigationRow } from "../lib/types.ts";

import {
  ViewTransition,
  createContext,
  useContext,
  useDeferredValue,
  memo,
  useMemo,
  useTransition,
  useId,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { Tooltip } from "@base-ui/react/tooltip";
import { Check, ChevronDown, ChevronRight, Copy, FileText, Link2, ListTree, Search, X } from "lucide-react";
import { kindInfo, sortGroups, unpackNavigation, type PackedNavigation } from "../lib/exports.ts";
import { address, packageHref } from "../lib/address.ts";
import { ScrollList } from "./scroll-list";
import { Identifier } from "../../docs-ui/index";

const KindTips = createContext<ReturnType<typeof Tooltip.createHandle<string>> | null>(null);

export function KindTooltips({ children }: { children: React.ReactNode }) {
  const [handle] = useState(() => Tooltip.createHandle<string>());
  return (
    <KindTips.Provider value={handle}>
      {children}
      <Tooltip.Root handle={handle}>
        {({ payload }) => (
          <Tooltip.Portal>
            <Tooltip.Positioner sideOffset={6} collisionPadding={8} className="kind-positioner">
              <Tooltip.Popup className="kind-tip">{payload}</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        )}
      </Tooltip.Root>
    </KindTips.Provider>
  );
}

export function KindIcon({
  kind,
  standalone = false,
  triggerId,
}: {
  kind?: string;
  standalone?: boolean;
  triggerId?: string;
}) {
  const handle = useContext(KindTips);
  const info = kindInfo(kind);
  const icon = (
    <span
      className={`kind-icon codicon codicon-${info.icon} ${info.tone}`}
      role={standalone ? "img" : undefined}
      aria-hidden={standalone ? undefined : true}
      aria-label={standalone ? info.label : undefined}
    />
  );
  if (!handle || !standalone) return icon;
  return (
    <Tooltip.Trigger
      id={triggerId}
      handle={handle}
      payload={info.label}
      delay={180}
      render={icon}
      tabIndex={triggerId ? undefined : 0}
    />
  );
}

export function DeclarationLink({
  kind,
  href,
  children,
}: {
  kind?: string;
  href?: string;
  children: React.ReactNode;
}) {
  const handle = useContext(KindTips);
  const id = useId();
  const content = (
    <>
      <KindIcon kind={kind} standalone triggerId={href ? id : undefined} />
      <span>{children}</span>
    </>
  );
  if (!href) return <span className="declaration-link">{content}</span>;
  // Let the link stay the only tab stop in a row.
  return (
    <DocsLink
      href={href}
      className="declaration-link"
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) handle?.open(id);
      }}
      onBlur={() => handle?.close()}
    >
      {content}
    </DocsLink>
  );
}

export function PendingSelection() {
  const pending = usePendingLink();
  return pending ? (
    <span className="pending-selection visually-hidden" role="status">
      Loading
    </span>
  ) : null;
}

const Group = memo(function Group({
  label,
  rows,
  expanded,
  mobile,
}: {
  label: string;
  rows: NavigationRow[];
  expanded: boolean;
  mobile?: boolean;
}) {
  const activeIndex = rows.findIndex((item) => item.active);
  // About 24 characters fit on one line in the narrow desktop rail.
  // Use one height for the whole virtual group so its spacers stay accurate.
  const multiline = rows.some((row) => row.label.length > 24);
  const group = useRef<HTMLDetailsElement>(null);
  const [initiallyOpen] = useState(expanded);
  // Reveal a newly selected row without closing groups the reader opened.
  useLayoutEffect(() => {
    if (activeIndex >= 0 && group.current) group.current.open = true;
  }, [activeIndex]);
  return (
    <details className="nav-group" data-multiline={multiline} ref={group} open={initiallyOpen}>
      <summary>
        <KindIcon kind={rows[0]?.kind} />
        {label}
        <span className="group-count">{rows.length}</span>
        <ChevronRight />
      </summary>
      <ScrollList label={label} items={rows} activeIndex={activeIndex}>
        {({ label, href, active }) => (
          <DocsLink href={href} className="nav-item" aria-current={active} title={label}>
            <PendingSelection />
            {active && !mobile && (
              <ViewTransition name="grain-selection" default="none" share="grain-shared">
                <i aria-hidden="true" className="active-marker" />
              </ViewTransition>
            )}
            <span>
              <Identifier text={label} />
            </span>
          </DocsLink>
        )}
      </ScrollList>
    </details>
  );
});

export function SymbolRail({
  packed,
  overview,
  id,
  entryPoint,
  search,
  onOverview,
  mobile,
}: {
  packed: PackedNavigation;
  overview: string;
  id: PackageKey;
  entryPoint?: EntryPoint;
  search: string;
  onOverview: boolean;
  mobile?: boolean;
}) {
  const rows = useMemo(() => unpackNavigation(packed), [packed]);
  const push = useNavigate();
  const [filter, setFilter] = useState("");
  const term = useDeferredValue(filter.trim().toLowerCase());
  const groups = useMemo(() => {
    const grouped = new Map<string, NavigationRow[]>();
    for (const row of rows) {
      if (!row.label.toLowerCase().includes(term)) continue;
      const key = kindInfo(row.kind).plural;
      const group = grouped.get(key);
      if (group) group.push(row);
      else grouped.set(key, [row]);
    }
    return [...grouped.keys()].sort(sortGroups).map((label) => [label, grouped.get(label)!] as const);
  }, [rows, term]);
  return (
    <nav className="symbol-rail" aria-label={mobile ? "Browse package exports" : "Package exports"}>
      <form
        onSubmit={event => {
          event.preventDefault();
          const query = new URLSearchParams();
          for (const [key, value] of new FormData(event.currentTarget)) query.append(key, String(value));
          push(packageHref(id) + "?" + query);
        }}
        role="search"
        action={packageHref(id)}
        className="symbol-input"
        aria-label="Search all declarations"
      >
        {entryPoint && <input type="hidden" name="entry" value={entryPoint.path} />}
        {entryPoint?.conditions?.map((c) => (
          <input key={c} type="hidden" name="condition" value={c} />
        ))}
        <Search aria-hidden="true" />
        <input
          name="q"
          autoComplete="off"
          aria-label="Find a symbol"
          placeholder="Find a symbol…"
          maxLength={96}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {filter ? (
          <button type="button" aria-label="Clear symbol search" onClick={() => setFilter("")}>
            <X />
          </button>
        ) : (
          <kbd>/</kbd>
        )}
        {filter.trim() && (
          <button type="submit" className="search-all">
            Search all members for “{filter.trim()}”
          </button>
        )}
      </form>
      <div className="symbol-scroll" aria-busy={term !== filter.trim().toLowerCase()}>
        <DocsLink
          className="nav-item overview-link"
          href={overview}
          aria-current={onOverview && !search ? "page" : undefined}
        >
          <FileText />
          Overview
          <PendingSelection />
        </DocsLink>
        <div className="nav-label">API reference</div>
        {groups.map(([label, entries], i) => {
          return (
            <Group
              key={label + "-" + term}
              mobile={mobile}
              rows={entries}
              label={label}
              expanded={
                Boolean(term) ||
                entries.some((row) => row.active) ||
                (i === 0 && !rows.some((row) => row.active))
              }
            />
          );
        })}
        {!groups.length && <p className="rail-empty">No matching exports.</p>}
      </div>
    </nav>
  );
}

export function CopyAction({ text, label }: { text?: string; label: string }) {
  const { copied, failed, copyAction } = useCopy(1800);
  const state = copied ? "Copied" : failed ? "Copy failed" : "";
  const Icon = state === "Copied" ? Check : text ? Copy : Link2;
  return (
    <Button
      type="button"
      className="copy-action"
      variant={text ? "ghost" : "outline"}
      size="sm"
      action={() => copyAction(text ?? location.href)}
      aria-label={state || label}
      title={state || label}
    >
      <Icon aria-hidden="true" />
      <span aria-live="polite">{state || label}</span>
    </Button>
  );
}

export function Install({ id }: { id: PackageKey }) {
  const [manager, setManager] = useOptimisticChoice<string>("npm");
  const npm = !id.ecosystem || id.ecosystem === "npm";
  const command =
    id.ecosystem === "cargo"
      ? "cargo add " + id.name + "@=" + id.version
      : id.ecosystem === "pypi"
        ? "pip install " + id.name + "==" + id.version
        : manager + (manager === "npm" ? " install " : " add ") + id.name + "@" + id.version;
  return (
    <div className="install-panel">
      {npm && (
        <ToggleGroup
          className="install-tabs"
          aria-label="Package manager"
          variant="joined"
          size="sm"
          value={[manager]}
          changeAction={([name]) => {
            if (name) setManager(name);
          }}
        >
          {["npm", "pnpm", "yarn", "bun"].map((name) => (
            <ToggleGroupItem key={name} value={name}>
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <div className="install-command">
        <code>
          <span aria-hidden="true">$ </span>
          {command}
        </code>
        <CopyAction key={command} text={command} label="Copy" />
      </div>
    </div>
  );
}

export function VersionPicker({ id }: { id: PackageKey }) {
  const push = useNavigate();
  const [pending, navigate] = useTransition();
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function dismiss(e: PointerEvent | KeyboardEvent) {
      if (
        ref.current?.open &&
        (("key" in e && e.key === "Escape") || (e.target instanceof Node && !ref.current.contains(e.target)))
      )
        ref.current.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismiss);
    };
  }, []);
  return (
    <details className="version-picker" ref={ref}>
      <summary title="Change package version" aria-busy={pending}>
        <span>v{id.version}</span>
        <ChevronDown />
      </summary>
      <form
        action="/open"
        onSubmit={(event) => {
          const version = String(new FormData(event.currentTarget).get("version") ?? "").trim();
          const target = address(id.name, version || "latest", id.ecosystem);
          if (!target) return;
          event.preventDefault();
          if (ref.current) ref.current.open = false;
          navigate(() => push(packageHref(target)));
        }}
      >
        <input name="registry" type="hidden" value={id.ecosystem ?? "npm"} />
        <input name="package" type="hidden" value={id.name} />
        <label>
          {id.ecosystem === "npm" ? "Version or tag" : "Version or latest"}
          <input
            name="version"
            maxLength={128}
            placeholder="latest"
            spellCheck={false}
            autoCapitalize="none"
          />
        </label>
        <button type="submit" className="primary-button">
          Open release
        </button>
      </form>
    </details>
  );
}

export function OnThisPage() {
  const [sections, setSections] = useState<{ label: string; id: string }[]>([]);
  const [active, setActive] = useState("");
  useEffect(() => {
    const article = document.querySelector(".reference-content");
    if (!article) return;
    const collect = () => {
      const headings = [...article.querySelectorAll<HTMLElement>("h3[id]")].map((node) => {
        const label = node.dataset.anchor || node.textContent || "";

        return { label, id: node.id };
      });
      setSections(headings);
    };
    collect();
    const observer = new MutationObserver(collect);
    observer.observe(article, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    function update() {
      const last =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1 &&
        window.scrollY > 0;
      // Several anchors can share a scroll position on a short reference page.
      const target = sections.find((item) => "#" + item.id === location.hash);
      const rect = target && document.getElementById(target.id)?.getBoundingClientRect();
      const targetInView = rect && rect.top >= 60 && rect.top < window.innerHeight;
      const current =
        targetInView && (last || window.scrollY === 0)
          ? target
          : last
            ? sections.at(-1)
            : (sections.findLast(
                (item) => (document.getElementById(item.id)?.getBoundingClientRect().top ?? Infinity) < 140,
              ) ?? sections[0]);
      setActive(current?.id ?? "");
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("hashchange", update);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("hashchange", update);
      window.removeEventListener("resize", update);
    };
  }, [sections]);
  return sections.length > 1 ? (
    <nav className="page-outline" aria-label="On this page">
      <h2>
        <ListTree aria-hidden="true" />
        On this page
      </h2>
      {sections.map(({ label, id }) => (
        <DocsLink
          onClick={() => {
            document
              .getElementById(id)
              ?.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')
              ?.click();
          }}
          href={"#" + id}
          key={id}
          aria-current={active === id ? "location" : undefined}
        >
          {label}
        </DocsLink>
      ))}
    </nav>
  ) : null;
}
