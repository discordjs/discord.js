import { DocsProvider } from "@graindoc/reference";
import { site } from "../catalog";
import { stagePage, clearStage } from "../routes/npm/-preload";
import type { Release } from "@graindoc/reference/lib/types";
import { Link, useRouter } from "@tanstack/react-router";
import { PendingTarget, Target } from "@graindoc/reference/components/docs-link";
import { createContext, useContext, useEffect, useState, type ComponentProps, type ReactNode } from "react";

const ActiveRelease = createContext<Release | undefined>(undefined);
export const PublishRelease = createContext<(release?: Release) => void>(() => {});

/** Access the current reference from a search box or other navigation control. */
export function useActiveRelease(name?: string) {
  const release = useContext(ActiveRelease);
  return !name || release?.id.name === name ? release : undefined;
}

function InternalLink({ href, ...props }: ComponentProps<"a"> & { href: string }) {
  const router = useRouter();
  const url = new URL(href, "https://docs.invalid");
  return (
    <Target.Provider value={href}>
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
  const [release, setRelease] = useState<Release>();
  const router = useRouter();
  const [waiting, setWaiting] = useState<string>();
  useEffect(() => {
    let generation = 0;
    const stop = router.history.block({
      enableBeforeUnload: false,
      async blockerFn({ action, nextLocation: next, currentLocation: current }) {
        const ticket = ++generation;
        setWaiting(undefined);
        if (
          (action !== "PUSH" && action !== "REPLACE") ||
          (next.pathname === current.pathname && next.search === current.search) ||
          (next.pathname !== "/" && !site.target(next.href).id)
        ) {
          clearStage();
          return false;
        }
        const delay = setTimeout(() => {
          if (ticket === generation) setWaiting(next.href);
        }, 150);
        try {
          // The route loader owns error rendering, including a rejected stage.
          await stagePage(next.href).catch(() => undefined);
          return ticket !== generation;
        } finally {
          clearTimeout(delay);
          if (ticket === generation) setWaiting(undefined);
        }
      },
    });
    return () => {
      generation++;
      stop();
      clearStage();
    };
  }, [router]);
  return (
    <PendingTarget.Provider value={waiting}>
      <ActiveRelease.Provider value={release}>
        <PublishRelease.Provider value={setRelease}>
          <DocsProvider
            Link={InternalLink}
            navigate={(href, options) =>
              router.navigate({
                href,
                replace: options?.replace,
                resetScroll: options?.scroll,
                viewTransition: options?.viewTransition,
              })
            }
          >
            {children}
          </DocsProvider>
        </PublishRelease.Provider>
      </ActiveRelease.Provider>
      {waiting && (
        <div role="status" className="navigation-progress">
          <span className="visually-hidden">Loading reference</span>
        </div>
      )}
    </PendingTarget.Provider>
  );
}
