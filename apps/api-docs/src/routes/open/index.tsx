import { createFileRoute } from '@tanstack/react-router';
import { resolveRelease } from '~/npm/resolve';

export const Route = createFileRoute('/open/')({
	ssr: false,
	beforeLoad: ({ location }) => resolveRelease(location.href),
});
