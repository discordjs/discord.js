# discord.js API reference

This standalone TanStack Start app lives alongside the website and guide. It uses Vite for local development and Cloudflare Workers for server rendering.

## Run locally

Use Node.js 24.17 or newer and pnpm 12.23.0. From the repository root, run

```sh
pnpm --filter @discordjs/api-docs install --frozen-lockfile
cd apps/api-docs
pnpm dev
```

The production build downloads the pinned releases from npm and generates the router and Cloudflare types. Run these commands from this directory to check the production build.

```sh
pnpm build
pnpm typecheck
pnpm test
pnpm preview
```

With the preview running, use another terminal in this directory for the browser checks.

```sh
pnpm exec playwright install chromium
for suite in docs events navigation versions; do
  node "tests/browser-discord-$suite.mjs" http://localhost:3278 || exit 1
done
```

## How a page works

Start in the route file. Each route chooses what to read and what to render.

| Resource | Example | Route under `src/routes` |
| --- | --- | --- |
| Home | `/` | `index.tsx` |
| Package | `/npm/@discordjs/rest/2.6.3` | `npm/@{-$scope}.$package.{-$version}.tsx` |
| Declaration | `/npm/discord.js/latest/Client` | `npm/@{-$scope}.$package.$version.$symbol.$.tsx` |
| Member | `/npm/discord.js/14.28.1/Client/login` | Same declaration route with the member path |
| Bookmarks | `/bookmarks` | `bookmarks.tsx` |
| History | `/history` | `history.tsx` |

The declaration loader reads the package and selects a single declaration.

```ts
const { snapshot, db } = await context.queryClient.fetchQuery(packageQuery(href));
const row = await db.get(declarationMetadata(selected));
if (!row) throw notFound();
```

The AQL statement in `src/data/aql.ts` joins exports to declarations by symbol ID. It accounts for aliases and overloads. The loader returns the selection, snapshot key and page metadata. The shared `Reference` component reads the same query with `useSuspenseQuery` and renders Grain’s `ReferencePage`. Overviews skip the declaration query. Search calls `db.all` on the same index and filters results locally.

TanStack Query owns the package cache. Each SSR request gets its own QueryClient. Hydration opens the snapshot that rendered the HTML. Navigations check latest again after five minutes. Pinned versions stay fresh while cached. Router keeps a page match for one minute and preloads the destination before changing the URL.

## Where data comes from

- `src/catalog.ts` lists Discord packages and pinned versions. The build extracts pins and prerenders their overviews. The browser can fetch a pinned index directly. Third-party links resolve in the browser. History includes all releases and bookmarks show Discord packages only.
- `src/data/packages.ts` defines the package query and two TanStack Start server functions. GET returns a compressed index. POST reads exact declaration IDs. DataLoader groups up to 256 IDs per SQLite read on both SSR and browser navigation.
- `src/data/database.server.ts` opens one SQLite-backed Durable Object per Discord package. It imports a release once in a transaction using `src/data/storage.ts`. Runtime latest uses the compiler, npm version, integrity and entry point to identify a snapshot. Grain ships the extractor as WASM, so building requires no Rust toolchain.
- `src/routes/npm/-http.ts` sets HTML cache headers. Pinned pages allow one year of shared caching within a deployment. Latest pages allow five minutes and another five minutes of stale revalidation. Only a GET for a specific snapshot gets an immutable response. Missing pages use no-store.
- `src/reference/uri.ts` translates Grain links to resource paths. Repeated entry conditions and symbol segments retain their order.
- `src/components/` contains the shell, navigation, search and rendering. Change member rows in `member-list.tsx` and search ranking in `search-symbols.ts`.

Grain includes Tailwind v4. The app registers its source directory and theme in `src/style.css`. Use utilities on app components. Keep overrides for Grain's internal markup in the matching file under `src/styles/`. These rules use the components layer so utilities can override them.

## Deployment

Review `cloudflare.config.ts` before deploying. The default Worker is `discordjs-api-docs`. The Cloudflare CLI provisions the SQLite-backed `PackageDatabase` class on deployment. Authenticate before running `pnpm deploy`. Local preview uses local storage.
