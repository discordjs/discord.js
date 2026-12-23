import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

const referenceSearch = {
  parseSearch: (search: string) => {
    const params = new URLSearchParams(search);
    return Object.fromEntries(
      [...new Set(params.keys())].map((k) => [
        k,
        params.getAll(k).length === 1 ? params.get(k) : params.getAll(k),
      ]),
    );
  },
  stringifySearch: (search: Record<string, unknown>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(search))
      for (const part of Array.isArray(v) ? v : [v]) if (part != null) params.append(k, String(part));
    return params.size ? "?" + params : "";
  },
};

export function getRouter() {
  const queryClient = new QueryClient();
  return createRouter({
    context: { queryClient },
    Wrap: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
    defaultPendingMs: Infinity,
    defaultStaleTime: 60_000,
    routeTree,
    scrollRestoration: true,
    defaultPreload: false,
    defaultViewTransition: true,
    ...referenceSearch,
  });
}
declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
