import { useEffect } from "react";
import { useNavigate } from "react-router";
import { resolveLocation } from "@graindoc/reference/client/resolve";
import { ReferenceSkeleton } from "@graindoc/reference/components/reference-skeleton";
export function ResolveRelease() {
  const go = useNavigate();
  useEffect(() => {
    let active = true;
    resolveLocation(new URL(location.href)).then((next) => {
      if (active) go(next || "/explore", { replace: true });
    });
    return () => {
      active = false;
    };
  }, [go]);
  return <ReferenceSkeleton />;
}
