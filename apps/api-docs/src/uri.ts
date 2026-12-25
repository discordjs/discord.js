// /npm/discord.js/latest/Client and /npm/@discordjs/rest/2.6.3/REST
// have the same structure once we account for the optional scope.
function splitNpmPath(pathname: string) {
	const parts = pathname.split('/');
	const versionIndex = pathname.startsWith('/npm/@') ? 4 : 3;
	return {
		packagePath: parts.slice(0, versionIndex).join('/'),
		version: parts[versionIndex],
		symbols: parts.slice(versionIndex + 1),
	};
}

// Grain writes ?symbol=Client&symbol=login. Public URLs use /Client/login.
export function resourceUri(href: string) {
	if (!href.startsWith('/npm/')) return href;
	const url = new URL(href, 'https://docs.invalid');
	const names = url.searchParams.getAll('symbol');
	const { packagePath, version, symbols } = splitNpmPath(url.pathname);
	if (!names.length || symbols.length) return href;
	const release = version || 'latest';
	const path = release === 'latest' && names.length === 1 ? names[0].split('.') : names;
	// Keep empty and relative segments out of the URL path.
	if (path.some((part) => ['', '.', '..'].includes(part))) return href;

	url.searchParams.delete('symbol');
	return [packagePath, release, ...path.map(encodeURIComponent)].join('/') + url.search + url.hash;
}

export function grainHref(uri: string) {
	if (!uri.startsWith('/npm/')) return uri;
	const url = new URL(uri, 'https://docs.invalid');
	const { packagePath, version, symbols } = splitNpmPath(url.pathname);
	if (!symbols.length) return uri;
	url.searchParams.delete('symbol');
	for (const name of symbols) url.searchParams.append('symbol', decodeURIComponent(name));
	return packagePath + '/' + version + url.search + url.hash;
}

// Repeated conditions and symbols are ordered, and numeric names are strings.
export function parseSearch(search: string) {
	const params = new URLSearchParams(search);
	return Object.fromEntries(
		[...new Set(params.keys())].map((key) => {
			const values = params.getAll(key);
			return [key, values.length === 1 ? values[0] : values];
		}),
	);
}

export function stringifySearch(search: Record<string, unknown>) {
	const entries = Object.entries(search).flatMap(([key, value]) => {
		const values = Array.isArray(value) ? value : [value];
		return values.filter((item) => item != null).map((item) => [key, String(item)]);
	});
	return entries.length ? '?' + new URLSearchParams(entries) : '';
}
