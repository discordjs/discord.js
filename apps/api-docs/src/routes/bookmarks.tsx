import { createFileRoute } from "@tanstack/react-router";
import { Library } from "../library";

export const Route = createFileRoute("/bookmarks")({
  component: () => <Library section="saved" />,
});
