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

Edit `src/catalog.ts` to change the releases in the switcher. The build extracts each pin, writes a compressed package and index, and prerenders its overview. Symbol queries render separately. The browser preloads the sibling version index so switching versions can reuse local data.

The `latest` route resolves npm metadata at runtime. The `@graindoc/reference/cloudflare` adapter caches extracted data in R2 and rendered responses at the edge. The site supplies its package catalog and Worker bindings in `src/reference/generate.server.ts`. Release identity and the compiler digest keep cached outputs separate across updates.

## Grain dependencies

Install the published `@graindoc/reference` package with the rest of the workspace dependencies. It includes JavaScript, declarations, CSS and a precompiled WASM extractor. Building this site requires no Rust toolchain or local Grain checkout.

TanStack Start owns routing. The `@graindoc/reference/tanstack-start` adapter handles loaders, streaming, hydration and version switching. Its navigation provider keeps the old article visible until the new symbol is ready. Repeated `symbol` and `condition` query keys preserve nested paths and entry-point conditions.

## Finding the right file

| Change | Start here |
| --- | --- |
| Packages, ordering and pinned versions | `src/catalog.ts` |
| Server function, page layout and loader configuration | `src/reference/docs.tsx` |
| Navigation, search and layout providers | `src/shell.tsx` |
| Signature wrapping and safe fallbacks | `src/reference/signature-layout.ts` |
| Inherited members and overrides | `src/members/use-members.ts` |
| Member row markup | `src/members/member-list.tsx` |
| Search ranking and visibility | `src/search/search-symbols.ts` |

Grain includes Tailwind v4. The app registers its source directory and theme in `src/style.css`. Use utilities on app components. Keep overrides for Grain's internal markup in the matching file under `src/styles/`. These rules use the components layer so utilities can override them.

## Deployment

Review `cloudflare.config.ts` before deploying. The default Worker is `discordjs-api-docs` and its `DOCS` binding expects the R2 bucket `discordjs-api-docs-cache`. Provision the bucket in the target account and authenticate the Cloudflare CLI before running `pnpm deploy`. Local preview uses local storage.
