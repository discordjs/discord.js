import { createFileRoute } from "@tanstack/react-router";
import { servePack } from "../reference/generate.server";
export const Route = createFileRoute("/packs/$name")({
  server: { handlers: { GET: ({ params, request }) => servePack(params.name, request) } },
});
