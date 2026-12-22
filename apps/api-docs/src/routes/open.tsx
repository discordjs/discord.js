import { createFileRoute } from "@tanstack/react-router";
import { resolveRelease } from "@graindoc/reference/tanstack-start";

export const Route = createFileRoute("/open")({
  ssr: false,
  beforeLoad: resolveRelease,
});
