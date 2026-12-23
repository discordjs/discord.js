import { useLibrary } from '@graindoc/reference/components/library';
import { createFileRoute } from '@tanstack/react-router';
import { ReleaseList } from '../components/library/release-list';

export const Route = createFileRoute('/history')({
	component: History,
});

function History() {
	const { recent } = useLibrary();
	return <ReleaseList title="History" releases={recent} empty="Recently viewed releases will appear here." />;
}
