import { defineConfig } from "cf/config";
export default defineConfig({
  worker: {
    name: "discordjs-api-docs",
    workersDev: true,
    assets: { htmlHandling: "none" },
    env: { ASSETS: { type: "assets" }, DOCS: { type: "r2", name: "discordjs-api-docs-cache" } },
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat", "fetch_redirect_error"],
    entrypoint: "@tanstack/react-start/server-entry",
    cache: { enabled: true },
    limits: { cpuMs: 3000, subrequests: 8 },
  },
});
