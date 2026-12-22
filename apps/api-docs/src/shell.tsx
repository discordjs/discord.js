import { MemberList } from "./member-list";
import { DocsProvider } from "@graindoc/reference/docs-ui";
import { layoutSignature } from "./signature-layout.ts";
import { ReferenceOptions } from "@graindoc/reference/components/reference-options";
import { UnbrandedPackage } from "@graindoc/reference/components/package-mark";
import { useLocation } from "react-router";
import { SearchSource, SymbolSearch } from "./symbol-search";
import type { Release } from "@graindoc/reference/lib/types";
import { useState, type ReactNode } from "react";
import { TooltipProvider } from "@graindoc/reference/ui/tooltip";
import { LibraryProvider, SiteHeader } from "@graindoc/reference/components/library";
import { DocsLink } from "@graindoc/reference/components/docs-link";
import { homeReference } from "./catalog";
import { target } from "./selection";
import { Bookmark, History } from "lucide-react";
import { PackageMenu, PackageTrigger } from "./package-switcher";
const options = {
  MemberList,
  distinguishSources: true,
  showKind: true,
  filterEvents: true,
  foldDependencies: true,
};
export function Shell({ children }: { children: ReactNode }) {
  const [release, setRelease] = useState<Release>();
  const location = useLocation();
  const { pathname, search } =
    location.pathname === "/" ? new URL(homeReference, "https://docs.invalid") : location;
  const { id, pkg } = target(pathname + search);
  return (
    <TooltipProvider delay={350}>
      <UnbrandedPackage value="discord.js">
        <LibraryProvider>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <SiteHeader
            pathname={pathname}
            showReexports={false}
            search={
              pkg ? <SymbolSearch release={release?.id.name === pkg.name ? release : undefined} /> : undefined
            }
            brand={
              <span>
                discord<span className="brand-suffix">.js</span>
              </span>
            }
            primary={<PackageTrigger name={id?.name} />}
            navigation={
              <nav className="library-tools" aria-label="Library">
                {(
                  [
                    ["/bookmarks", "Bookmarks", Bookmark],
                    ["/history", "History", History],
                  ] as const
                ).map(([href, label, Icon]) => (
                  <DocsLink
                    key={href}
                    href={href}
                    title={label}
                    aria-label={label}
                    aria-current={pathname === href ? "page" : undefined}
                  >
                    <Icon size={17} />
                  </DocsLink>
                ))}
              </nav>
            }
          />
          <ReferenceOptions value={options}>
            <DocsProvider layoutSignature={layoutSignature}>
              <SearchSource.Provider value={setRelease}>{children}</SearchSource.Provider>
            </DocsProvider>
          </ReferenceOptions>
          <PackageMenu current={id?.name} />
        </LibraryProvider>
      </UnbrandedPackage>
    </TooltipProvider>
  );
}
