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

To follow `/npm/discord.js/latest/Client`, open `src/routes/npm/@{-$scope}.$package.{-$version}/`.

1. The parent in `route.tsx` calls `getPackage`. It reads package metadata, exports and public declaration summaries. Navigation and search share those summaries.
2. The child in `$symbol.$.tsx` calls `getDeclaration` while the parent loads. The server function joins the export path to the requested declaration and returns it. The loader uses `parentMatchPromise` to include the package result without fetching it again.
3. `SymbolArticle` reads both results with `Route.useLoaderData()` and passes them to `Reference`. A member URL such as `/npm/discord.js/14.28.1/Client/login` follows the same steps.
4. For the package overview, `index.tsx` needs only the parent result. The home route in `src/routes/index.tsx` calls both server functions in parallel for the latest discord.js Client.

## How a component reads data

Open `src/components/members/member-list.tsx`. When `MemberList` calls `useMembers`, Grain groups the requested member IDs into batches. `MemberProvider` connects those batches to `getMemberDetails({ data: { href, ids } })`. The provider sits above Suspense so React can retry rendering without starting the same read again.

TanStack Start runs the handler on the server, including when the browser calls it. The handler selects the fields needed for signatures, summaries and inheritance. Filtering the loaded list runs locally. Full linked declarations use a separate read in `src/components/reference.tsx`.

Functions ending in `Query` build AQL statements. Server functions starting with `get` execute them with `db.get` or `db.all` and return data. Keep a view's selection in its file. Only shared statements belong in `src/reference/queries.ts`.

## Where to make changes

- `src/db.server.ts` exports the shared AQL connection. The Worker entry point in `src/server.ts` hosts one SQLite Durable Object per package. Grain handles storage, release imports and extraction. The app needs no Rust toolchain.
- `src/catalog.ts` lists available packages and versions. The build extracts pinned releases and prerenders their overviews. Latest resolves at runtime. Third-party links resolve in the browser.
- `src/routes/npm/-http.ts` sets HTML cache headers. Shared caches can keep pinned pages for a year and latest pages for five minutes with another five minutes of stale revalidation. Missing pages use no-store. TanStack Router reuses loaded matches for five minutes.
- `src/reference/uri.ts` translates Grain links into resource paths while preserving repeated entry conditions and symbol segments.
- `src/components/members/member-entry.tsx` renders each member. `src/components/search/search-symbols.ts` ranks local search results. The bookmarks and history routes read from the browser with `useLibrary()` and pass releases to `src/components/library/release-list.tsx`.

Vite runs the native React Compiler through `@vitejs/plugin-react` and `oxc-transform-react`.

Grain includes Tailwind v4. The app registers its source directory and theme in `src/style.css`. Use utilities on app components. Keep overrides for Grain's internal markup in the matching file under `src/styles/`. These rules use the components layer so utilities can override them.

## Deployment

Review `cloudflare.config.ts` before deploying. The default Worker is `discordjs-api-docs`. The Cloudflare CLI provisions the SQLite-backed `PackageDatabase` class on deployment. Authenticate before running `pnpm deploy`. Local preview uses local storage.
