import { createFileRoute } from "@tanstack/react-router";
import { Library } from "../library";

export const Route = createFileRoute("/history")({
  component: () => <Library section="recent" />,
});
