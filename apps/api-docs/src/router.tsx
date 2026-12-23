import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, Link } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { parseSearch, stringifySearch } from "./reference/uri";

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
    parseSearch,
    stringifySearch,
    defaultErrorComponent: ReferenceError,
  });
}

function ReferenceError() {
  return (
    <main className="mx-auto my-[10vh] max-w-xl p-8">
      <h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
      <button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
    </main>
  );
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
