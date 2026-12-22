import { gunzipSync, gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { defineConfig, type Plugin } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

import { pins, pinRoute, pinnedAsset } from "./src/catalog.ts";
import { buildPack } from "./src/build-pack.ts";
import { fetchManifest } from "./src/manifest.server.ts";
import { releaseManifest } from "./src/latest.ts";
import { openPack } from "./src/pack.ts";

const bytes = readFileSync(
  new URL("./compiler/target/wasm32-wasip1/release/grain_registry_worker.wasm", import.meta.url),
);
const compiler = createHash("sha256").update(bytes).digest("hex").slice(0, 20);
const buildPins: Plugin = {
  name: "grain-pins",
  apply: "build",
  applyToEnvironment: (env) => env.name === "client",
  async buildStart() {
    const wasm = new WebAssembly.Module(bytes);
    this.emitFile({
      type: "asset",
      fileName: "_headers",
      source: pins
        .flatMap((pkg) =>
          [".pack", ".index"].map(
            (ext) =>
              pinnedAsset(pkg, compiler) + ext + "\n  Cache-Control: public, max-age=31536000, immutable\n",
          ),
        )
        .join(""),
    });
    for (const pkg of pins) {
      const manifest = releaseManifest(pkg.name, await fetchManifest(pkg.name, pkg.version));
      const source = await buildPack(wasm, pkg, manifest);
      // A version overview needs only the final gzip member. Compress it
      // more aggressively here than is worthwhile on runtime misses.
      const index = gzipSync(gunzipSync(openPack(source).index), { level: 9 });
      this.emitFile({
        type: "asset",
        fileName: pinnedAsset(pkg, compiler).slice(1) + ".index",
        source: index,
      });
      this.emitFile({ type: "asset", fileName: pinnedAsset(pkg, compiler).slice(1) + ".pack", source });
    }
  },
};

export default defineConfig({
  worker: { format: "es" },
  resolve: {
    alias: {
      "grain-browser-compiler": fileURLToPath(
        new URL(
          "../dist/grain.wasip1-browser.js",
          "file://" +
            createRequire(import.meta.url).resolve(
              "@graindoc/wasm",
            ),
        ),
      ),
    },
  },
  define: {
    __HTML_BUILD__: JSON.stringify(randomUUID()),
    __EXTRACTOR__: JSON.stringify(compiler),
  },
  plugins: [
    buildPins,
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart({
      // Both routes already share the same renderer. Splitting the tiny
      // wrappers adds a second round trip after the data is ready.
      router: {
        codeSplittingOptions: {
          splitBehavior: ({ routeId }) => (routeId === "/npm/$" || routeId === "/" ? [] : undefined),
        },
      },
      prerender: {
        enabled: true,
        crawlLinks: false,
        autoStaticPathsDiscovery: false,
        concurrency: 1,
        failOnError: true,
      },
      pages: pins.map((pkg) => ({
        path: pinRoute(pkg),
        prerender: {
          enabled: true,
          outputPath: pinnedAsset(pkg, compiler) + ".html",
          onSuccess: ({ html }) => {
            if (!html.includes("data-render=") || !html.includes("overview-heading"))
              throw Error("Invalid pinned overview " + pinRoute(pkg));
          },
        },
      })),
    }),
    react(),
    tailwind(),
  ],
});
