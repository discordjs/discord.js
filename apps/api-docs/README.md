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

## Releases and caching

The switcher and build catalog contain only discord.js packages. Links to third-party declarations can load the target package on demand in the browser. History includes every release you open, including third-party dependencies. Bookmarks are filtered to the discord.js ecosystem.

Edit `src/catalog.ts` to change the releases in the switcher. The build extracts each pin, writes a compressed package and index, and prerenders its overview. Symbol paths render separately. TanStack Query shares each package index across symbol pages and search. Opening a declaration calls the route’s server function with the required symbol IDs.

The Worker entry re-exports the default TanStack Start handler and the SQLite-backed PackageDatabase Durable Object. The npm route serves prerendered overviews for pinned versions. Symbol paths and `latest` use SSR. Public route headers in `src/routes/npm/-http.ts` let Workers Cache keep pinned HTML for a year within a deployment and latest HTML for five minutes with five minutes of stale revalidation. Browsers revalidate HTML on reuse. Following [TanStack Start’s ISR guide](https://tanstack.com/start/latest/docs/framework/react/guide/isr), HTML freshness belongs to route headers. Only a GET for a specific snapshot receives an immutable cache header. The declaration POST accepts batches of IDs and does not set shared cache headers.

Each Discord package has a SQLite-backed Durable Object. The first request for a release imports the navigation index and declaration rows in one transaction. Pinned releases use build assets. For `latest`, the object checks npm at runtime and keys the release by compiler, package, version, integrity and entry point. Missing releases are extracted from npm and written to SQLite. Grain packs are only used as import inputs.

SSR batches symbol IDs requested by AQL in the same render pass. SQLite returns only matching declarations. The browser batches up to 256 IDs per server function call. Search uses the local index. Static pinned overviews do not need a database round trip at request time.

## Grain dependencies

Install the published `@graindoc/reference` package with the rest of the workspace dependencies. It includes JavaScript, declarations, CSS and a precompiled WASM extractor. Building this site requires no Rust toolchain or local Grain checkout.

## Following a request

The loader and component for each resource live together in the route file.

| Resource | Example URI | Route under `src/routes` |
| --- | --- | --- |
| Home | `/` | `index.tsx` |
| Package overview | `/npm/discord.js` or `/npm/@discordjs/rest/2.6.3` | `npm/@{-$scope}.$package.{-$version}.tsx` |
| Declaration | `/npm/discord.js/latest/Client` | `npm/@{-$scope}.$package.$version.$symbol.$.tsx` |
| Nested member | `/npm/discord.js/14.28.1/Client/login` | Same declaration route, with the remaining path naming the member |

The overview reads only the release index. The declaration loader joins exports to declarations with AQL and passes the selected ID to the layout. The optional scope starts with `@`. Entry points, conditions, overloads, filters and search stay in the query string. `src/reference/uri.ts` translates Grain links and existing `?symbol=` URLs to these paths.

`-release.ts` defines the TanStack Query options for a package. The router creates a fresh QueryClient for each SSR request. Only the release key and page metadata need to cross the SSR boundary. On hydration the browser uses that key to open the same release. The loader checks latest again after five minutes. Pinned versions stay fresh while cached.

`-functions.ts` contains the Start server functions for the index and batched declaration reads. Pinned browser navigation can fetch a static index directly. External packages resolve in the browser.

Router caches page matches for one minute. Search parameters are loader dependencies. Navigation calls Router’s `preloadRoute` to keep the current URL and article together until the next match is ready.

## Database queries

`@graindoc/aql` defines the language. `@graindoc/crawler/aql` runs statements and plans cross-package reads. Server functions import one `db` from `src/reference/database.server.ts`. Pass an AQL statement directly to `db.get` for the first match or `db.all` for every match. `db.batch` returns one result per statement in input order. Each call uses its own AQL connection. When SSR already has the selected package view, the description query reuses that view to avoid a second database read.

```ts
import { eq, Method, Package, select } from "@graindoc/aql";
import { db } from "./reference/database.server";

const methods = await db.all(
  select({ name: Method.name, owner: Package.name, version: Package.version })
    .from(Method)
    .where(eq(Method.name, "login")),
);
```

A `Symbol` represents one binding within a package. Join `Export.symbolId` to `Declaration.symbolId` to find declarations by public path, including aliases. Filter by `Declaration.id` or `Declaration.overload` to request a single signature. Query exports and declarations separately when listing both for one symbol so each alias appears only once.

A query can start at any declaration collection. The catalog includes pinned releases and runtime snapshots already stored for this compiler. A pinned release and an npm snapshot can share a version. Use `Package.alias` to distinguish them. To restrict a statement to a package, use a standard AQL selection such as `select(Method).from(select(Package).where(eq(Package.name, "discord.js")))`. Package metadata queries skip symbol indexes. Browser search runs against the local index and makes no requests while typing.

## Finding the right file

| Change | Start here |
| --- | --- |
| Packages, ordering and pinned versions | `src/catalog.ts` |
| Shared package layout and HTTP headers | `src/routes/npm/-layout.tsx`, `src/routes/npm/-http.ts` |
| Navigation, search and layout providers | `src/components/shell.tsx` |
| Index and declaration server functions | `src/routes/npm/-functions.ts` |
| SQLite import and reads | `src/reference/database.server.ts`, `src/reference/storage.ts` |
| Inherited members and overrides | `@graindoc/reference/members` |
| Member row markup | `src/components/member-list.tsx` |
| Search ranking and visibility | `src/components/search-symbols.ts` |

Grain includes Tailwind v4. The app registers its source directory and theme in `src/style.css`. Use utilities on app components. Keep overrides for Grain's internal markup in the matching file under `src/styles/`. These rules use the components layer so utilities can override them.

## Deployment

Review `cloudflare.config.ts` before deploying. The default Worker is `discordjs-api-docs`. The Cloudflare CLI provisions the SQLite-backed `PackageDatabase` class on deployment. Authenticate before running `pnpm deploy`. Local preview uses local storage.
