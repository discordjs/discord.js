import { compiler, referencePages, referencePins } from "@graindoc/reference/build";
import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

import { pins } from "./src/catalog.ts";

export default defineConfig({
  worker: { format: "es" },
  define: {
    __EXTRACTOR__: JSON.stringify(compiler),
  },
  plugins: [
    referencePins(pins),
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart(referencePages(pins)),
    react(),
    tailwind(),
  ],
});
