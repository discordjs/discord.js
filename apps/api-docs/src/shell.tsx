import { MemberList } from "./members/member-list";
import { DocsProvider } from "@graindoc/reference/docs-ui";
import { layoutSignature } from "@graindoc/reference/signature-layout";
import { ReferenceOptions } from "@graindoc/reference/members";
import { UnbrandedPackage } from "@graindoc/reference/components/package-mark";
import { useLocation } from "@tanstack/react-router";
import { SymbolSearch } from "./search/symbol-search";
import { useActiveRelease } from "@graindoc/reference/tanstack-start";
import type { ReactNode } from "react";
import { TooltipProvider } from "@graindoc/reference/ui/tooltip";
import { LibraryProvider, SiteHeader } from "@graindoc/reference/components/library";
import { DocsLink } from "@graindoc/reference/components/docs-link";
import { site } from "./catalog";
import { Bookmark, History } from "lucide-react";
import { PackageMenu, PackageTrigger } from "./package-switcher";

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
  const href = location.pathname === "/" ? site.homeReference : location.href;
  const pathname = href.split("?")[0];
  const { id } = site.target(href);
  const release = useActiveRelease(id?.name);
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
            search={id ? <SymbolSearch release={release} /> : null}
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
