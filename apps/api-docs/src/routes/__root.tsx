import { LibraryProvider } from '@graindoc/reference/components/library';
import { ReferenceOptions } from '@graindoc/reference/members';
import { TooltipProvider } from '@graindoc/reference/ui/tooltip';
import { createRootRoute, HeadContent, Scripts, Outlet } from '@tanstack/react-router';
import { MemberList } from '../components/members/member-list';
import { Navigation } from '../components/navigation';
import css from '../style.css?url';

const referenceOptions = {
	MemberList,
	distinguishSources: true,
	showKind: true,
	filterEvents: true,
	foldDependencies: true,
};

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: 'utf-8' },
			{ name: 'viewport', content: 'width=device-width, initial-scale=1' },
			{ name: 'robots', content: 'noindex,nofollow' },
			{ title: 'discord.js · API Reference' },
		],
		links: [
			{ rel: 'stylesheet', href: css },
			{ rel: 'icon', href: 'data:,' },
		],
	}),
	component: () => (
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
				<script
					dangerouslySetInnerHTML={{
						__html:
							'try{document.documentElement.dataset.theme=localStorage.getItem("grain.theme")==="dark"?"dark":"light"}catch{}',
					}}
				/>
			</head>
			<body>
				<Navigation>
					<TooltipProvider delay={350}>
						<LibraryProvider>
							<ReferenceOptions value={referenceOptions}>
								<Outlet />
							</ReferenceOptions>
						</LibraryProvider>
					</TooltipProvider>
				</Navigation>
				<Scripts />
			</body>
		</html>
	),
});
