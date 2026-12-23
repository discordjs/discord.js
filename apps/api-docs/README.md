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

Edit `src/catalog.ts` to change the releases in the switcher. The build extracts each pin, writes a compressed package and index, and prerenders its overview. Symbol queries render separately. The browser fetches the selected index and reuses the two most recent releases. Opening a declaration requests its compressed blocks on demand. Each block contains up to 64 declarations.

The Worker entry re-exports the default TanStack Start handler and the SQLite-backed PackageDatabase Durable Object. The npm route serves prerendered overviews for pinned versions. Symbol queries and `latest` use SSR. Public route headers in `src/reference/docs.tsx` let Workers Cache keep pinned HTML for a year within a deployment and latest HTML for five minutes with five minutes of stale revalidation. Browsers revalidate HTML on reuse.

Each Discord package has a SQLite-backed Durable Object. The first request for a release imports the navigation index and declaration rows in one transaction. Pinned releases use build assets. For `latest`, the object checks npm at runtime and keys the release by compiler, package, version, integrity and entry point. It reads the matching legacy R2 pack once if present, otherwise it extracts from npm. New releases are written only to SQLite. The R2 binding remains available for migration and older clients requesting full packs.

SSR batches symbol IDs requested by AQL in the same render pass. SQLite returns only matching declarations. The browser still requests compressed blocks, which SQLite reconstructs in source order. Search uses the local index. Static pinned overviews do not need a database round trip at request time.

## Grain dependencies

Install the published `@graindoc/reference` package with the rest of the workspace dependencies. It includes JavaScript, declarations, CSS and a precompiled WASM extractor. Building this site requires no Rust toolchain or local Grain checkout.

TanStack Start owns routing. The `@graindoc/reference/tanstack-start` adapter handles loaders, streaming, hydration and version switching. Its navigation provider keeps the old article visible until the new symbol is ready. Repeated `symbol` and `condition` query keys preserve nested paths and entry-point conditions.

Declare queries with `@graindoc/aql` and use `connect` from `@graindoc/crawler/aql` to execute them. The Start server function queries the selected declaration with AQL against a SQLite-backed package view. Only the page description and loader data cross the network. Search joins public symbols to their owners once per package view so hidden and private owners do not expose members in results. Typing requires no server calls or declaration downloads.

## Finding the right file

| Change | Start here |
| --- | --- |
| Packages, ordering and pinned versions | `src/catalog.ts` |
| Server function, page layout and loader configuration | `src/reference/docs.tsx` |
| Navigation, search and layout providers | `src/shell.tsx` |
| AQL queries and SSR | `src/reference/queries.ts`, `src/reference/generate.server.ts` |
| SQLite import and reads | `src/reference/database.server.ts`, `src/reference/storage.ts` |
| Inherited members and overrides | `@graindoc/reference/members` |
| Member row markup | `src/members/member-list.tsx` |
| Search ranking and visibility | `src/search/search-symbols.ts` |

Grain includes Tailwind v4. The app registers its source directory and theme in `src/style.css`. Use utilities on app components. Keep overrides for Grain's internal markup in the matching file under `src/styles/`. These rules use the components layer so utilities can override them.

## Deployment

Review `cloudflare.config.ts` before deploying. The default Worker is `discordjs-api-docs` and its `DOCS` binding expects the R2 bucket `discordjs-api-docs-cache`. Provision the bucket in the target account and authenticate the Cloudflare CLI before running `pnpm deploy`. Local preview uses local storage.
