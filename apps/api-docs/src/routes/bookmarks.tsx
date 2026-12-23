import { useLibrary } from '@graindoc/reference/components/library';
import { createFileRoute } from '@tanstack/react-router';
import { isDiscordPackage } from '../catalog';
import { ReleaseList } from '../components/library/release-list';

export const Route = createFileRoute('/bookmarks')({
	component: Bookmarks,
});

function Bookmarks() {
	const { saved } = useLibrary();
	return (
		<ReleaseList
			title="Bookmarks"
			releases={saved.filter(({ name }) => isDiscordPackage(name))}
			empty="Bookmark a release to see it here."
		/>
	);
}
