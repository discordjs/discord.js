import { createRootRoute, HeadContent, Scripts, Outlet } from '@tanstack/react-router';
import { LibraryProvider } from '../ui/library';
import { Navigation } from '../ui/navigation';
import { TooltipProvider } from '../ui/primitives/tooltip';
import css from '../style.css?url';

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
							<Outlet />
						</LibraryProvider>
					</TooltipProvider>
				</Navigation>
				<Scripts />
			</body>
		</html>
	),
});
