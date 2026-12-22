import { redirect } from "@tanstack/react-router";
import { resolveLocation } from "@graindoc/reference/client/resolve";

// Resolve npm tags in the browser. Only the allowlisted latest routes use SSR.
export async function resolveRelease({ location }: { location: { href: string } }) {
  const href = await resolveLocation(new URL(location.href, "https://docs.invalid"));
  throw redirect({ href: href || "/", replace: true });
}
