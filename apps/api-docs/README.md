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

| Resource    | Example                                | Route under `src/routes`                            |
| ----------- | -------------------------------------- | --------------------------------------------------- |
| Home        | `/`                                    | `index.tsx`                                         |
| Package     | `/npm/@discordjs/rest/2.6.3`           | `npm/@{-$scope}.$package.{-$version}.tsx`           |
| Declaration | `/npm/discord.js/latest/Client`        | `npm/@{-$scope}.$package.{-$version}.$symbol.$.tsx` |
| Member      | `/npm/discord.js/14.28.1/Client/login` | Same declaration route with the member path         |
| Bookmarks   | `/bookmarks`                           | `bookmarks.tsx`                                     |
| History     | `/history`                             | `history.tsx`                                       |

The package loader calls `packageQuery` in `npm/-package.ts`. Its AQL projections fetch package details, export paths and public declaration summaries. The package overview and symbol routes share that result through `PackageRoute.useLoaderData()`. Search ranks these summaries locally.

The symbol loader calls `declarationQuery` in `npm/-declaration.ts`. It joins the public export path to declarations by symbol ID and selects the requested overload. Home loads the latest discord.js package and its Client declaration in parallel. Start serializes the typed results. TanStack Router reuses loaded matches for five minutes, matching the freshness window for latest.

## Where data comes from

- `src/db.server.ts` exports the shared AQL connection and binds one SQLite Durable Object per package. Concurrent loaders and streamed reads share one RPC session per package until the response finishes. Grain owns SQL storage, release imports and the WASM extractor. The app needs no Rust toolchain.
- `src/routes/npm/-queries.ts` scopes reads to a package URI and defines which declarations are public. `src/components/reference.tsx` requests related declarations by ID in batches of up to 256.
- `src/catalog.ts` lists available packages and exact versions. The build extracts pins and prerenders their overviews. The overview route serves static HTML for ordinary pinned requests. Latest resolves at runtime. Third-party links resolve in the browser.
- `src/routes/npm/-http.ts` sets HTML cache headers. Shared caches can keep pinned pages for a year and latest pages for five minutes with another five minutes of stale revalidation. Missing pages use no-store.
- `src/reference/uri.ts` translates Grain links into resource paths while preserving repeated entry conditions and symbol segments.
- `src/components/` contains the shell, navigation, search and rendering. Change member rendering in `member-list.tsx` and search ranking in `search-symbols.ts`.

Vite runs the native React Compiler through `@vitejs/plugin-react` and `oxc-transform-react`.

Grain includes Tailwind v4. The app registers its source directory and theme in `src/style.css`. Use utilities on app components. Keep overrides for Grain's internal markup in the matching file under `src/styles/`. These rules use the components layer so utilities can override them.

## Deployment

Review `cloudflare.config.ts` before deploying. The default Worker is `discordjs-api-docs`. The Cloudflare CLI provisions the SQLite-backed `PackageDatabase` class on deployment. Authenticate before running `pnpm deploy`. Local preview uses local storage.
