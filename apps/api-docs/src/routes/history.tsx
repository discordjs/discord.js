import { createFileRoute } from "@tanstack/react-router";
import { useLibrary } from "@graindoc/reference/components/library";
import { ReleaseList } from "../components/release-list";

export const Route = createFileRoute("/history")({
  component: History,
});

function History() {
  const { recent } = useLibrary();
  return (
    <ReleaseList title="History" entries={recent} empty="Recently viewed releases will appear here." />
  );
}
