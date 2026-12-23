import { packageHref } from '@graindoc/reference/lib/address';
import type { PackageItem } from '@graindoc/reference/lib/types';
import { useState } from 'react';
import { ReleaseEntry } from './release-entry';
import { ReleaseFilter } from './release-filter';

interface ReleaseListProps {
	title: string;
	entries: PackageItem[];
	empty: string;
}

export function ReleaseList({ title, entries, empty }: ReleaseListProps) {
	const [query, setQuery] = useState('');
	const filter = query.trim().toLowerCase();
	const releases = entries.filter(({ name, version }) => (name + '@' + version).toLowerCase().includes(filter));
	return (
		<main id="main" className="mx-auto my-12 max-w-2xl px-4 text-sm">
			<h1 className="text-xl">{title}</h1>
			<ReleaseFilter value={query} onChange={setQuery} />
			<ul>
				{releases.map((release) => (
					<ReleaseEntry key={packageHref(release)} release={release} />
				))}
			</ul>
			{!releases.length && <p role="status">{query ? 'No matching releases.' : empty}</p>}
		</main>
	);
}
