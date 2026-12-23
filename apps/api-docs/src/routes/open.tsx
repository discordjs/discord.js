import { createFileRoute, redirect } from "@tanstack/react-router";
import { resolveLocation } from "@graindoc/reference/client/resolve";

export async function resolveRelease({ location }: { location: { href: string } }) {
  const href = await resolveLocation(new URL(location.href, "https://docs.invalid"));
  throw redirect({ href: href || "/", replace: true });
}

export const Route = createFileRoute("/open")({
  ssr: false,
  beforeLoad: resolveRelease,
});
