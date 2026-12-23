// Grain emits repeated symbol parameters. Keep that format inside the SDK.
export function resourceUri(href: string) {
  if (!href.startsWith("/npm/")) return href;
  const url = new URL(href, "https://docs.invalid");
  const parts = url.pathname.split("/");
  const version = parts[2].startsWith("@") ? 4 : 3;
  const symbols = url.searchParams.getAll("symbol");
  if (!symbols.length || parts.length > version + 1) return href;

  if (!parts[version]) parts[version] = "latest";
  const path = parts[version] === "latest" && symbols.length === 1 ? symbols[0].split(".") : symbols;
  if (path.some((part) => !part || part === "." || part === "..")) return href;
  url.searchParams.delete("symbol");
  return [...parts, ...path.map(encodeURIComponent)].join("/") + url.search + url.hash;
}

export function grainHref(uri: string) {
  if (!uri.startsWith("/npm/")) return uri;
  const url = new URL(uri, "https://docs.invalid");
  const parts = url.pathname.split("/");
  const path = parts.splice(parts[2].startsWith("@") ? 5 : 4);
  if (!path.length) return uri;
  url.searchParams.delete("symbol");
  for (const part of path) url.searchParams.append("symbol", decodeURIComponent(part));
  return parts.join("/") + url.search + url.hash;
}

// Repeated conditions and symbols are ordered, and numeric names are strings.
export function parseSearch(search: string) {
  const params = new URLSearchParams(search);
  return Object.fromEntries(
    [...new Set(params.keys())].map((key) => {
      const values = params.getAll(key);
      return [key, values.length === 1 ? values[0] : values];
    }),
  );
}

export function stringifySearch(search: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    for (const part of Array.isArray(value) ? value : [value]) {
      if (part != null) params.append(key, String(part));
    }
  }
  return params.size ? "?" + params : "";
}
