import { Explorer } from "@graindoc/reference/components/explorer";
import { useLocation } from "react-router";
export function Browse() {
  const { pathname, search } = useLocation();
  const query = new URLSearchParams(search);
  return (
    <Explorer
      key={pathname}
      section={pathname === "/history" ? "recent" : pathname === "/bookmarks" ? "saved" : undefined}
      initial={query.get("q") ?? ""}
      invalid={query.has("invalid")}
    />
  );
}
