import { resourceUri } from "../reference/uri";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { resolveLocation } from "@graindoc/reference/client/resolve";

export async function resolveRelease(uri: string): Promise<never> {
  const href = await resolveLocation(new URL(uri, "https://docs.invalid"));
  throw redirect({ href: resourceUri(href || "/"), replace: true });
}

export const Route = createFileRoute("/open")({
  ssr: false,
  beforeLoad: ({ location }) => resolveRelease(location.href),
});
