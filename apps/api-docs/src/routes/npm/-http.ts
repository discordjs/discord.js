import { site } from "../../catalog";

type Metadata = { href: string; latest?: boolean; snapshot?: string; description?: string };
export function pageHead({ loaderData }: { loaderData?: Metadata }) {
  const { id, selected } = site.target(loaderData?.href ?? "/");
  const title = [selected.path.join("."), id?.name, "API Reference"].filter(Boolean).join(" · ");
  const description = loaderData?.description;
  return { meta: description ? [{ title }, { name: "description", content: description }] : [{ title }] };
}

export function cacheHeaders({ loaderData: data }: { loaderData?: Metadata }): Record<string, string> {
  if (!data?.snapshot) return { "Cache-Control": "private, no-store" };
  return {
    "Cache-Control": data.latest
      ? "public, max-age=0, s-maxage=300, stale-while-revalidate=300"
      : "public, max-age=0, s-maxage=31536000",
  };
}
