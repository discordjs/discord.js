import { createFileRoute } from "@tanstack/react-router";
import { servePack } from "../generate.server";
export const Route = createFileRoute("/packs/$name")({
  server: { handlers: { GET: ({ params, request }) => servePack(params.name, request) } },
});
