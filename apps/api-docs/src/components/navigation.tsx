import { layoutSignature } from "@graindoc/reference/signature-layout";
import { grainHref, resourceUri } from "../reference/uri";
import { DocsProvider } from "@graindoc/reference";
import { site } from "../catalog";
import { Link, useRouter } from "@tanstack/react-router";
import { PendingTarget, Target } from "@graindoc/reference/components/docs-link";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";

function InternalLink({ href, ...props }: ComponentProps<"a"> & { href: string }) {
  const router = useRouter();
  const uri = resourceUri(href);
  const url = new URL(uri, "https://docs.invalid");
  return (
    <Target.Provider value={uri}>
      <Link
        {...props}
        to={url.pathname}
        search={router.options.parseSearch(url.search)}
        hash={url.hash.slice(1)}
        activeOptions={{ exact: true, includeHash: true }}
      />
    </Target.Provider>
  );
}

export function Navigation({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [waiting, setWaiting] = useState<string>();
  useEffect(() => {
    // Hold the URL as well as the article until Router has loaded the destination.
    let pending: typeof router.history.location | undefined;
    return router.history.block({
      enableBeforeUnload: false,
      async blockerFn({ action, nextLocation: next, currentLocation: current }) {
        pending = undefined;
        setWaiting(undefined);
        if (action !== "PUSH" && action !== "REPLACE") return false;
        if (next.pathname === current.pathname && next.search === current.search) return false;
        if (next.pathname !== "/" && !site.target(grainHref(next.href)).pkg) return false;
        pending = next;
        setWaiting(next.href);
        await router.preloadRoute({ to: next.pathname, search: router.options.parseSearch(next.search) });
        if (pending !== next) return true;
        setWaiting(undefined);
        return false;
      },
    });
  }, [router]);
  return (
    <PendingTarget.Provider value={waiting}>
      <DocsProvider
        layoutSignature={layoutSignature}
        Link={InternalLink}
        navigate={(href, options) =>
          router.navigate({
            href: resourceUri(href),
            replace: options?.replace,
            resetScroll: options?.scroll,
            viewTransition: options?.viewTransition,
          })
        }
      >
        {children}
      </DocsProvider>
      {waiting && (
        <div role="status" className="navigation-progress">
          <span className="visually-hidden">Loading reference</span>
        </div>
      )}
    </PendingTarget.Provider>
  );
}
