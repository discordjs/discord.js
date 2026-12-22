import { useRouter, useRouterState } from "@tanstack/react-router";
import { Router, createPath, type Navigator } from "react-router";
import { useMemo, useEffect, useState, useRef, type ReactNode } from "react";
import { PendingTarget } from "@graindoc/reference/components/docs-link";

import { stageReference, clearStage } from "./reference-loader";
import { pinnedPackage } from "./catalog";
import { local } from "./local";
import { target } from "./selection";
import { resolveLocation } from "@graindoc/reference/client/resolve";

// Existing registry controls use React Router links. TanStack owns the
// history and loaders, including repeated symbol and condition parameters.
export function RegistryLinks({ children }: { children: ReactNode }) {
  const router = useRouter();
  const loc = useRouterState({ select: (s) => s.resolvedLocation ?? s.location });
  const pending = useRouterState({ select: (s) => (s.isLoading ? s.location.href : undefined) });
  const [waiting, setWaiting] = useState<string>();
  const generation = useRef(0);
  useEffect(() => {
    function cancel() {
      generation.current++;
      clearStage();
      setWaiting(undefined);
    }
    window.addEventListener("popstate", cancel);
    return () => {
      generation.current++;
      clearStage();
      window.removeEventListener("popstate", cancel);
    };
  }, []);
  const navigator = useMemo<Navigator>(() => {
    const createHref: Navigator["createHref"] = (to) => (typeof to === "string" ? to : createPath(to));
    async function visit(href: string, replace: boolean) {
      const ticket = ++generation.current;
      const url = new URL(href, window.location.href);
      const isDocs = url.pathname === "/" || url.pathname.startsWith("/npm/") || url.pathname === "/open";
      const samePage = url.pathname === location.pathname && url.search === location.search;
      const delay = setTimeout(() => {
        if (ticket === generation.current) setWaiting(href);
      }, 150);
      try {
        if (isDocs && !samePage && url.origin === location.origin) {
          if (url.pathname !== "/" && !target(href).id) {
            href = (await resolveLocation(url)) || "/explore";
            if (ticket !== generation.current) return;
          }
          if (href.startsWith("/npm/") || url.pathname === "/") {
            await stageReference(href).catch(() => undefined);
          }
        }
        if (ticket === generation.current) {
          // The version picker opens an overview with no shared declaration.
          // Avoid capturing the entire old table for a cross-version fade.
          const pin = !url.search && pinnedPackage(url.pathname);
          const current = local.current?.reference.release.id;
          const switchingVersion = pin && pin.name === current?.name && pin.version !== current.version;
          await router.navigate({ href, replace, viewTransition: switchingVersion ? false : undefined });
        }
      } finally {
        clearTimeout(delay);
        if (ticket === generation.current) {
          clearStage();
          setWaiting(undefined);
        }
      }
    }
    return {
      createHref,
      go: (n) => router.history.go(n),
      push: (to) => void visit(createHref(to), false),
      replace: (to) => void visit(createHref(to), true),
    };
  }, [router]);
  return (
    <Router navigator={navigator} location={loc.href}>
      <PendingTarget.Provider value={waiting ?? pending}>{children}</PendingTarget.Provider>
      {waiting && (
        <div role="status" className="navigation-progress">
          <span className="visually-hidden">Loading reference</span>
        </div>
      )}
    </Router>
  );
}
