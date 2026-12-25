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
for suite in docs events navigation versions preload transitions npm; do
  node "tests/browser-discord-$suite.mjs" http://localhost:3278 || exit 1
done
```

## Browser packages

For packages outside the server catalog, the app starts a module worker on demand. A tag lookup resolves the exact public URL first. On the first visit to an exact release and entry, [the worker](src/npm/database.worker.ts) uses `createNpmStore` from `@graindoc/npm/store`. Grain handles extraction, IndexedDB persistence and stored type views. A later visit to that exact URL can read the saved release without contacting npm. Clearing site data removes the saved files.

- The server and worker use `packageReader` from `@graindoc/client/helpers` for [navigation](src/package.functions.ts), [article lookup](src/article-query.ts) and [member queries](src/members.ts). TanStack Router owns the results. Both sources use [the same selection rules](src/selection.ts). Only one binding can default to its first overload. A stale ID never selects an unrelated declaration.
- The app renders links and inline documentation. Grain resolves UTF-8 reference spans against the corresponding signature. Expansion uses the transformed view’s references. Local type views run in the worker with a bounded set of linked declarations. Server snapshots use the TypeScript resolver. Previewing a link or expanding a stored type never starts a new npm import. If browser extraction falls back to simplified types the page warns that some links and inherited members are missing. Retrying a full import uses a fresh worker. A failed retry leaves the offline copy intact.
- Keep Vite’s ES worker format enabled for dynamic compiler imports. Grain supplies the matching SQLite asset.

## How a page works

Start in the route. Read `loader` to see what the page fetches, then the component to see what it renders. The home page and npm routes share two server functions. Both read through Grain’s typed AQL helpers.

Unversioned package links show the latest release at the original URL. The TanStack Start plugin generates the route tree from these directories.

For example, `/npm/discord.js/latest/Client` matches two routes in `src/routes/npm/@{-$scope}/$package/{-$version}/`.

| File            | Server function                          | Result                                                                                                  |
| --------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `route.tsx`     | [`getPackage`](src/package.functions.ts) | `packageData` contains the package, exports and public declaration summaries for navigation and search. |
| `$symbol/$.tsx` | [`getArticle`](src/article.functions.ts) | `article` contains the selected declaration and its members.                                            |

The package layout renders the header and `<Outlet />`. The overview and symbol routes share `-reference.tsx`. Its loader skips the article on a plain overview and supports ID-only links. Catalog articles load in parallel with navigation. Browser articles wait for the worker to open a saved revision. The worker keeps that revision for subsequent reads even if another tab upgrades a simplified import.

The home page loads the latest discord.js Client using the same two server functions. Bookmarks and history render a header without package search.

## Async UI

Pages own navigation and data access. Leaf components receive values, links and Actions. For example, `PackageTitle` passes `selectAction` to `VersionPicker`. The picker submits the version through a React form Action. Its parent decides where to navigate.

Start work in an Action or loader and read the resulting promise with `use()` under a Suspense boundary. Give each boundary a useful fallback. For example, the signature stays readable while syntax highlighting loads, and a transition keeps the current signature visible during type expansion.

## Which declarations are visible

[Article lookup](src/article-query.ts) uses `reader.findExports(path)` with Grain’s public release default. An internal alias does not create a public URL. A public type can still refer to a declaration marked `internal`. [The application policy](src/queries.ts) sets `minimumRelease` to `internal` for linked declarations, member summaries, previews and type expansion. Grain continues to exclude hidden and private declarations. Navigation keeps each export’s release so the UI can distinguish aliases. The server validates the requested package and entry, and the browser uses the actual saved entry. URL parameters cannot change the release policy.

[Member queries](src/members.ts) select direct members by parent and inherited members by ID. To show override badges, the app follows the base chain and matches methods by name. A preview page uses one ordered ID query on either reader. Change its selection in `getPreviewRows` and render the new field in [preview-members.ts](src/ui/lib/preview-members.ts). The TypeScript row type follows the selection.

## Where to make changes

- `src/db.server.ts` exports the shared AQL connection. The Worker entry point re-exports `PackageDatabase`. The first query opens a SQLite Durable Object for that package. Grain handles storage, release imports and extraction. The app needs no Rust toolchain.
- `src/catalog.ts` lists available packages and versions. The build extracts pinned package data only. TanStack Start renders each overview, symbol and member on its first request. Latest resolves at runtime. Add an exact version to `pins` to keep its links server-rendered. Unpinned versions and third-party links resolve in the browser.
- `src/routes/npm/-http.ts` defines the cache lifetime for HTML and successful public GET server functions. Cloudflare caches pinned responses for a year per deployment and latest responses for five minutes. After expiry it can serve stale content while refreshing in the background for up to one day (pinned) or five minutes (latest). A deploy or eviction makes the next request render again. Browsers revalidate on reuse. Missing pages use no-store. TanStack Router reuses loaded matches for five minutes. For server snapshots, TanStack preloads visible symbols, members and adjacent articles after 350 ms. Package switches use intent preloading. Data Saver disables both. Each package uses a single data URL across all its symbols.
- `src/uri.ts` translates Grain links into resource paths while preserving repeated entry conditions and symbol segments.
- `src/ui/members/member-entry.tsx` renders each member. `src/ui/search/search-symbols.ts` ranks local search results. The bookmarks and history routes read from the browser with `useLibrary()` and pass releases to `src/ui/library/release-list.tsx`.

Vite runs the native React Compiler through `@vitejs/plugin-react` and `oxc-transform-react`.

The app owns its React components and styles in `src/ui`. Tailwind v4 scans `src` from `src/style.css`. Use utilities on app components. Keep overrides for the docs layout in the matching file under `src/styles/`. These rules use the components layer so utilities can override them.

## Deployment

Review `cloudflare.config.ts` before deploying. The default Worker is `discordjs-api-docs`. The Cloudflare CLI provisions the SQLite-backed `PackageDatabase` class on deployment. Authenticate before running `pnpm deploy`. Local preview uses local storage.
