import { createFileRoute } from "@tanstack/react-router";
import { Library } from "../components/library";

export const Route = createFileRoute("/history")({
  component: () => <Library section="recent" />,
});
