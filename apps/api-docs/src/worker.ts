import { latestManifest } from "./manifest.server";
import { revision } from "./latest";
import { renderState, type RenderState } from "./render.server";
import start from "@tanstack/react-start/server-entry";
import { env, waitUntil } from "cloudflare:workers";
import { serveHtml } from "./html-cache";

export default {
  fetch(request: Request) {
    const state: RenderState = {};
    return serveHtml(
      request,
      __HTML_BUILD__,
      async (input) => {
        const begin = Date.now();
        const result = await renderState.run(state, () => start.fetch(input));
        if (!result.headers.has("X-Grain-Source")) return result;
        const headers = new Headers(result.headers);
        headers.append("Server-Timing", "start;dur=" + (Date.now() - begin));
        return new Response(result.body, { status: result.status, headers });
      },
      () => caches.open("grain-html"),
      waitUntil,
      async () => (state.durable && !(await state.durable) ? undefined : state.source),
      {
        current: () => state.manifest && revision(state.manifest),
        check: async (name) => {
          state.refreshing = true;
          state.manifest = await latestManifest(name);
          return revision(state.manifest);
        },
      },
      import.meta.env.DEV ? undefined : (url) => env.ASSETS.fetch(url),
    );
  },
};
