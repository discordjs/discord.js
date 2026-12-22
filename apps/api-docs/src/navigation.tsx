import { useRouter } from "@tanstack/react-router";
import { PendingTarget } from "@graindoc/reference/components/docs-link";
import { useEffect, useState, type ReactNode } from "react";
import { stageReference, clearStage } from "./reference-loader";
import { target } from "./selection";

// Keep the current article and URL together until the next loader can reuse
// its prepared data. Back and Forward always follow the browser immediately.
export function ReferenceNavigation({ children }: { children: ReactNode }) {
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
          (next.pathname !== "/" && !target(next.href).id)
        ) {
          clearStage();
          return false;
        }
        const delay = setTimeout(() => {
          if (ticket === generation) setWaiting(next.href);
        }, 150);
        try {
          // The route loader owns error rendering, including a rejected stage.
          await stageReference(next.href).catch(() => undefined);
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
      {children}
      {waiting && (
        <div role="status" className="navigation-progress">
          <span className="visually-hidden">Loading reference</span>
        </div>
      )}
    </PendingTarget.Provider>
  );
}
