import { grainHref } from "../reference/uri";
import { MemberList } from "./member-list";
import { DocsProvider, DocsLink } from "@graindoc/reference";
import { layoutSignature } from "@graindoc/reference/signature-layout";
import { ReferenceOptions } from "@graindoc/reference/members";
import { UnbrandedPackage } from "@graindoc/reference/components/package-mark";
import { useLocation } from "@tanstack/react-router";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { SearchShortcut } from "@graindoc/reference/components/search-shortcut";
import { TooltipProvider } from "@graindoc/reference/ui/tooltip";
import { LibraryProvider, SiteHeader } from "@graindoc/reference/components/library";
import { site } from "../catalog";
import { Bookmark, History, Search } from "lucide-react";
import { PackageMenu, PackageTrigger } from "./package-switcher";

const SearchDialog = lazy(() => import("./search-dialog"));
function SymbolSearch({ href }: { href: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Search API reference"
        aria-keyshortcuts="Meta+K Control+K"
        className="quick-search mr-2 ml-auto h-8 w-[clamp(190px,25vw,380px)] max-w-none rounded-[10px] border-line bg-rail shadow-none hover:border-(--input-line) compact:mr-0 compact:w-10"
        onClick={() => setOpen(true)}
      >
        <Search />
        <span>Search API reference…</span>
        <SearchShortcut />
      </button>
      {open && (
        <Suspense fallback={null}>
          <SearchDialog {...{ href, open, setOpen }} />
        </Suspense>
      )}
    </>
  );
}

const referenceOptions = {
  MemberList,
  distinguishSources: true,
  showKind: true,
  filterEvents: true,
  foldDependencies: true,
};

const links = [
  { href: "/bookmarks", label: "Bookmarks", Icon: Bookmark },
  { href: "/history", label: "History", Icon: History },
];

function LibraryLinks({ pathname }: { pathname: string }) {
  return (
    <nav className="flex items-center gap-1 narrow:hidden" aria-label="Library">
      {links.map(({ href, label, Icon }) => (
        <DocsLink
          key={href}
          href={href}
          title={label}
          aria-label={label}
          aria-current={pathname === href ? "page" : undefined}
          className="grid size-8.5 place-items-center rounded-lg text-muted-foreground hover:bg-tint hover:text-brand aria-[current=page]:bg-tint aria-[current=page]:text-brand"
        >
          <Icon size={17} />
        </DocsLink>
      ))}
    </nav>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const href = location.pathname === "/" ? site.homeReference : grainHref(location.href);
  const pathname = href.split("?")[0];
  const { id, pkg } = site.target(href);
  return (
    <TooltipProvider delay={350}>
      <UnbrandedPackage value={id?.name}>
        <LibraryProvider>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <SiteHeader
            pathname={pathname}
            showReexports={false}
            search={pkg ? <SymbolSearch href={href} /> : null}
            brand={
              <span>
                discord<span className="text-brand">.js</span>
              </span>
            }
            primary={<PackageTrigger name={id?.name} />}
            navigation={<LibraryLinks pathname={pathname} />}
          />
          <ReferenceOptions value={referenceOptions}>
            <DocsProvider layoutSignature={layoutSignature}>{children}</DocsProvider>
          </ReferenceOptions>
          <PackageMenu current={id?.name} />
        </LibraryProvider>
      </UnbrandedPackage>
    </TooltipProvider>
  );
}
