import { createFileRoute } from "@tanstack/react-router";
import { useLibrary } from "@graindoc/reference/components/library";
import { ReleaseList } from "../components/release-list";
import { isDiscordPackage } from "../catalog";

export const Route = createFileRoute("/bookmarks")({
  component: Bookmarks,
});

function Bookmarks() {
  const { saved } = useLibrary();
  return (
    <ReleaseList
      title="Bookmarks"
      entries={saved.filter(({ name }) => isDiscordPackage(name))}
      empty="Bookmark a release to see it here."
    />
  );
}
