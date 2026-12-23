import { createFileRoute, redirect, Outlet } from '@tanstack/react-router';
import { site } from '../../catalog';
import { grainHref, resourceUri } from '../../reference/uri';
import { resolveRelease } from '../open';
import { packageQuery } from './-package';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}')({
	params: { parse: (params) => (params.package.startsWith('@') ? false : params) },
	ssr: ({ location }) => !!site.target(grainHref(location.href)).pkg,
	beforeLoad: ({ location: { href } }) => {
		const uri = resourceUri(href);
		if (uri !== href) throw redirect({ href: uri, replace: true });
		if (!site.target(grainHref(href)).id) return resolveRelease(grainHref(href));
	},
	loader: ({ location }) => {
		const href = grainHref(location.href);
		if (!site.target(href).pkg) return null;
		return packageQuery({ data: href.split(/[?#]/)[0] });
	},
	component: Outlet,
});
