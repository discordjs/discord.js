# discord.js API reference

This standalone TanStack Start app lives alongside the website and guide. It uses Vite for local development and Cloudflare Workers for server rendering.

## Run locally

Use Node.js 24.17 or newer, pnpm 12.23.0 and rustup. The toolchain file selects Rust and the WASI target. From the repository root, run

```sh
pnpm --filter @discordjs/api-docs install --frozen-lockfile
cd apps/api-docs
pnpm dev
```

The first run compiles the extractor. The production build also downloads the pinned releases from npm and generates the router and Cloudflare types. Run these commands from this directory to check the production build.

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

Edit `src/catalog.ts` to change the releases in the switcher. The build extracts each pin, writes a compressed package and index, and prerenders its overview. Symbol queries render separately. The browser preloads the sibling version index so switching versions can reuse local data.

The `latest` route resolves npm metadata at runtime. The Worker reuses extracted data in R2 and rendered responses in the edge cache. Release identity and the compiler digest keep cached outputs separate across updates.

The compiler in `compiler/` builds from source. Its local Grain TypeScript extractor includes source-map support for JavaScript documentation. The reference components live in `src/reference`, with reusable renderers in `src/docs-ui` and UI primitives in `src/ui`. No other checkout is required.

## Deployment

Review `cloudflare.config.ts` before deploying. The default Worker is `discordjs-api-docs` and its `DOCS` binding expects the R2 bucket `discordjs-api-docs-cache`. Provision the bucket in the target account and authenticate the Cloudflare CLI before running `pnpm deploy`. Local preview uses local storage.
