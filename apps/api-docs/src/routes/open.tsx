import { createFileRoute } from "@tanstack/react-router";
import { resolveRelease } from "../reference/resolve";

export const Route = createFileRoute("/open")({
  ssr: false,
  beforeLoad: resolveRelease,
});
