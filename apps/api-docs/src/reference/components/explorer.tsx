"use client";
import { Badge } from "../../ui/components/badge";
import { Button } from "../../ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../../ui/components/dropdown-menu";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyMedia } from "../../ui/components/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "../../ui/components/input-group";
import { SearchShortcut } from "./search-shortcut";
import { LayerCard } from "../../ui/components/layer-card";
import { Skeleton } from "../../ui/components/skeleton";
import { ToggleGroup, ToggleGroupItem } from "../../ui/components/toggle-group";
import { useNavigate } from "react-router";
import { DocsLink } from "./docs-link";
import type { LibrarySection, PackageItem } from "../lib/types.ts";

import { useTransition, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  Clock3,
  Download,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { packageHref, registries, type Registry } from "../lib/address.ts";
import { usePackageSearch } from "./use-package-search";
import { specifier } from "../lib/search.ts";
import { featured } from "../lib/featured.ts";

import { PackageMark, brand } from "./package-mark";
import { ClearHistory, SavePackage, useLibrary } from "./library";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const categories = ["All categories", "Frameworks", "UI", "Data", "Tooling", "Utilities"];
const titles = { saved: "Bookmarks", recent: "History" };

function Trend({ item }: { item: PackageItem }) {
  if (!item.trend?.length) return null;
  const trend = item.trend;
  const min = Math.min(...trend);
  const delta = Math.max(...trend) - min || 1;
  const points = trend.map((value, i) => [
    2 + i * (96 / (trend.length - 1 || 1)),
    25 - ((value - min) * 22) / delta,
  ]);
  const path = points.map(([x, y], i) => (i ? "L" : "M") + x + " " + y.toFixed(1)).join(" ");
  const id = "trend-" + (item.name + "-" + item.version).replace(/[^a-z0-9-]/gi, "-");
  return (
    <svg
      viewBox="0 0 100 32"
      className="trend"
      style={{ color: brand(item.name) }}
      aria-label={`Weekly downloads over 26 weeks, from ${compact.format(trend[0])} to ${compact.format(trend[trend.length - 1])}`}
      role="img"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".18" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + "V32H2Z"} fill={`url(#${id})`} />
      <path
        d={path}
        stroke="currentColor"
        fill="none"
        strokeWidth="1.7"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PackageCard({ item, grid }: { item: PackageItem; grid: boolean }) {
  const snapshot =
    item.ecosystem && item.ecosystem !== "npm"
      ? undefined
      : featured.npm.find((p) => p.name === item.name && p.version === item.version);
  const { name, version } = item;
  const data = { ...snapshot, ...item };
  const description = data.description || snapshot?.description;
  const info = (
    <>
      <div className="card-main">
        <PackageMark name={name} ecosystem={item.ecosystem} />
        <div className="card-identity">
          <h3>
            <DocsLink className="open-docs" href={packageHref(item)}>
              {name}
            </DocsLink>
          </h3>
          <Badge variant="version" title={version}>
            {version === "latest" ? "Current release" : "v" + version}
          </Badge>
        </div>
      </div>
      <SavePackage
        item={{
          ecosystem: item.ecosystem,
          name,
          version,
          description: description || "",
          weekly: data.weekly,
        }}
      />
      <p>{description || "Open package documentation and explore public exports."}</p>
    </>
  );
  const stats = (
    <div className="card-meta">
      {typeof data.weekly === "number" && Number.isFinite(data.weekly) ? (
        <span
          className="downloads"
          title={
            data.weekly.toLocaleString("en-US") +
            " downloads" +
            (data.end ? " in the week ending " + data.end : " this week")
          }
        >
          <Download aria-hidden="true" />
          {compact.format(data.weekly)}
          <span>/ week</span>
        </span>
      ) : (
        <span className="view-docs">
          View docs <ArrowRight aria-hidden="true" />
        </span>
      )}
      {data.trend && <Trend item={data} />}
    </div>
  );
  return (
    <li className="package-card">
      {grid ? (
        <LayerCard footer={stats}>{info}</LayerCard>
      ) : (
        <>
          {info}
          {stats}
        </>
      )}
    </li>
  );
}

function CategoryFilter({
  category,
  changeAction,
}: {
  category: string;
  changeAction: (value: string) => void | Promise<void>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Filter by category, ${category}`}
        render={
          <Button className="categories" variant={category === categories[0] ? "outline" : "secondary"} />
        }
      >
        <SlidersHorizontal data-icon="inline-start" aria-hidden="true" />
        <span>{category}</span>
        <ChevronDown data-icon="inline-end" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={category} changeAction={changeAction}>
          {categories.map((label) => (
            <DropdownMenuRadioItem key={label} value={label} closeOnClick>
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function updateQuery(text: string, registry: Registry) {
  const url = new URL(location.href);
  url.search = "";
  if (registry !== "npm") url.searchParams.set("registry", registry);
  if (text) url.searchParams.set("q", text);
  history.replaceState(history.state, "", url);
}

export function Explorer({
  children,
  section,
  initial = "",

  invalid = false,
}: {
  children?: React.ReactNode;
  section?: LibrarySection;
  initial?: string;

  invalid?: boolean;
}) {
  const push = useNavigate();
  const [opening, navigate] = useTransition();
  const library = useLibrary();
  const registry = "npm";
  const catalog = featured[registry];
  const label = registries[registry];
  const [value, setValue] = useState(initial);
  const [layout, setLayout] = useState("grid");
  const [category, setCategory] = useState(categories[0]);
  const nextPage = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const text = value.trim();
  const id = specifier(text, registry);
  const explicit = !!id && (text.lastIndexOf("@") > 0 || text.includes("=="));
  const query = id && explicit ? id.name : text;
  const results = usePackageSearch(section || explicit ? "" : query, registry, !section && !!query);
  const { loading, loadMore } = results;
  useLayoutEffect(() => {
    try {
      if (localStorage.getItem("grain.view") === "list") setLayout("list");
    } catch {}
    if (location.hash === "#search") input.current?.focus();
  }, []);

  function change(next: string) {
    setValue(next);
    if (!section) updateQuery(next.trim(), registry);
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !section &&
      id &&
      (explicit ||
        catalog.some((item) => item.name === text) ||
        items.some((item) => item.name === text) ||
        (!loading && (results.failed || !items.length)))
    ) {
      const target = explicit ? id : (items.find((item) => item.name === id.name) ?? id);
      navigate(() => push(packageHref(target)));
    } else if (text) {
      document.getElementById("browse-heading")?.focus();
    }
  }
  let items: PackageItem[] = section
    ? library[section].filter(
        (item) =>
          (!item.ecosystem || item.ecosystem === "npm") &&
          item.name.toLowerCase().includes(text.toLowerCase()),
      )
    : !text
      ? catalog.filter((p) => category === categories[0] || category === p.category)
      : results.failed && !results.next
        ? catalog.filter((p) => (p.name + " " + p.description).toLowerCase().includes(query.toLowerCase()))
        : results.items;
  if (!section && explicit && id)
    items = [
      {
        ...id,
        description:
          catalog.find((p) => p.name === id.name && p.version === id.version)?.description ||
          items.find((p) => p.name === id.name)?.description ||
          "Open documentation for this release.",
      },
    ];
  // Show the last page during a same-registry lookup. Submission and pagination
  // must still consult only the current query.
  const visible = loading && !items.length ? results.previous : items;
  function choose(mode: string) {
    setLayout(mode);
    try {
      localStorage.setItem("grain.view", mode);
    } catch {}
  }
  const more = results.next && !results.failed;
  useEffect(() => {
    const element = nextPage.current;
    if (!element || loading || !more) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        loadMore();
      },
      { rootMargin: "250px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [more, loading, loadMore]);
  const popularHeading =
    category === categories[0] ? "Popular packages" : category === "UI" ? "UI packages" : category;
  const PendingIcon = section === "saved" ? Bookmark : section ? Clock3 : Search;
  return (
    <main id="main" className={"explorer" + (section ? " personal" : "")}>
      <section className="hero">
        {children}
        <div className="hero-copy">
          <h1>{section ? titles[section] : "Explore packages"}</h1>
          <p>
            {section === "saved"
              ? "Your saved packages and versions, kept in this browser."
              : section
                ? "Revisit the package documentation you’ve opened in this browser."
                : "Find API docs, types, and dependencies for npm packages."}
          </p>
          <div className="lookup-bar">
            <form onSubmit={submit} action="/open" className="lookup" role="search">
              <input type="hidden" name="registry" value={registry} />
              <InputGroup size="lg">
                <InputGroupAddon>
                  <Search aria-hidden="true" />
                </InputGroupAddon>
                <InputGroupInput
                  id="search"
                  aria-keyshortcuts={section ? undefined : "Meta+K Control+K"}
                  ref={input}
                  name="package"
                  type="search"
                  aria-label={section ? "Filter packages" : "Search " + label + " packages"}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={343}
                  placeholder={section ? "Filter packages…" : "Search npm packages…"}
                  value={value}
                  onChange={(e) => change(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      change("");
                      input.current?.blur();
                    }
                  }}
                />
                <InputGroupAddon align="inline-end">
                  {value ? (
                    <InputGroupButton
                      size="icon-sm"
                      type="button"
                      onClick={() => {
                        change("");
                        input.current?.focus();
                      }}
                      aria-label="Clear search"
                    >
                      <X />
                    </InputGroupButton>
                  ) : (
                    !section && <SearchShortcut />
                  )}
                  {!section && text && (
                    <Button
                      type="submit"
                      disabled={opening}
                      aria-busy={opening}
                      size="icon-sm"
                      aria-label={"Search " + label}
                    >
                      <ArrowRight aria-hidden="true" />
                    </Button>
                  )}
                </InputGroupAddon>
              </InputGroup>
            </form>
          </div>
          {invalid && !value && (
            <p role="alert" className="invalid">
              Use a package name with an optional version or tag.
            </p>
          )}
        </div>
      </section>
      <section className="browse" aria-busy={!!loading} aria-labelledby="browse-heading">
        <div className="browse-bar">
          <h2 id="browse-heading" tabIndex={-1}>
            {section
              ? section === "recent"
                ? "Recently viewed"
                : "Saved packages"
              : text
                ? "Search results"
                : popularHeading}
            {!text && !section && (
              <Badge variant="count" className="total">
                {items.length}
              </Badge>
            )}
          </h2>
          <div className="browse-actions">
            {!section && !text && <CategoryFilter category={category} changeAction={setCategory} />}
            {section === "recent" && library.recent.length > 0 && <ClearHistory />}
            <ToggleGroup
              aria-label="Display"
              variant="segment"
              size="icon"
              spacing={1}
              value={[layout]}
              changeAction={([mode]) => {
                if (mode) choose(mode);
              }}
            >
              {(
                [
                  [LayoutGrid, "grid"],
                  [List, "list"],
                ] as const
              ).map(([Icon, mode]) => (
                <ToggleGroupItem
                  value={mode}
                  key={mode}
                  aria-label={mode === "grid" ? "Grid view" : "List view"}
                >
                  <Icon aria-hidden="true" />
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
        <div role="status" className="visually-hidden">
          {loading ? "Searching " + label : items.length + " packages shown"}
        </div>
        {text && !explicit && results.failed && !loading && (
          <p className="notice">
            {label} search is unavailable.{" "}
            {results.next ? "Your results are still here." : "Showing matching featured packages."}{" "}
            <button onClick={loadMore}>Retry</button>
          </p>
        )}
        {text && !section && !loading && id && !items.some((p) => p.name === id.name) && (
          <DocsLink href={packageHref(id)} className="direct">
            Open {text} directly <ArrowRight />
          </DocsLink>
        )}
        {visible.length ? (
          <>
            {layout === "list" && !section && !text && (
              <div className="list-head" aria-hidden="true">
                <span>Package</span>
                <span>Description</span>
                <span>
                  Weekly downloads <span>26-week trend</span>
                </span>
              </div>
            )}
            <ul className={"packages " + layout} data-stale={visible !== items || undefined}>
              {visible.map((item) => (
                <PackageCard item={item} grid={layout === "grid"} key={packageHref(item)} />
              ))}
            </ul>
          </>
        ) : loading ? (
          <div className={"packages " + layout} aria-hidden="true">
            {[0, 1, 2].map((n) => (
              <Skeleton key={n} className="package-card" />
            ))}
          </div>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PendingIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>
                {text ? "No matching packages" : section === "recent" ? "No history yet" : "No bookmarks yet"}
              </EmptyTitle>
              <EmptyDescription>
                {text
                  ? "Try another name or keyword."
                  : section === "recent"
                    ? "Packages you open will appear here."
                    : "Select the bookmark icon on a package to save it here."}
              </EmptyDescription>
            </EmptyHeader>
            {section && (
              <DocsLink href="/" className="direct">
                Explore packages <ArrowRight aria-hidden="true" />
              </DocsLink>
            )}
          </Empty>
        )}
        {Boolean(more) && <div ref={nextPage} aria-hidden="true" />}
      </section>
    </main>
  );
}
