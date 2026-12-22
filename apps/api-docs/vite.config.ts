import { compiler, referencePins } from "@graindoc/reference/build";
import { randomUUID } from "node:crypto";
import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

import { pins } from "./src/catalog.ts";
import { pinRoute } from "@graindoc/reference/catalog";
import { pinnedAsset } from "@graindoc/reference/paths";

export default defineConfig({
  worker: { format: "es" },
  define: {
    __HTML_BUILD__: JSON.stringify(randomUUID()),
    __EXTRACTOR__: JSON.stringify(compiler),
  },
  plugins: [
    referencePins(pins),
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
