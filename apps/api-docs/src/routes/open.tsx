import { createFileRoute } from "@tanstack/react-router";
import { resolveRelease } from "../resolve";

export const Route = createFileRoute("/open")({
  ssr: false,
  beforeLoad: resolveRelease,
});
