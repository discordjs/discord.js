import { useState } from 'react';
import { isDiscordPackage } from '../../catalog';
import { Header } from '../header';
import { packageHref } from '../lib/address';
import type { PackageItem } from '../lib/types';
import { SavePackage } from '../library';
import { ReleaseEntry } from './release-entry';
import { ReleaseFilter } from './release-filter';

interface ReleaseListProps {
	title: string;
	releases: PackageItem[];
	empty: string;
}

export function ReleaseList({ title, releases, empty }: ReleaseListProps) {
	const [query, setQuery] = useState('');
	const filter = query.trim().toLowerCase();
	const matches = releases.filter(({ name, version }) => `${name}@${version}`.toLowerCase().includes(filter));
	return (
		<>
			<Header />
			<main id="main" className="mx-auto my-12 max-w-2xl px-4 text-sm">
				<h1 className="text-xl">{title}</h1>
				<ReleaseFilter value={query} onChange={setQuery} />
				<ul>
					{matches.map((release) => (
						<ReleaseEntry
							key={packageHref(release)}
							href={packageHref(release)}
							release={release}
							action={isDiscordPackage(release.name) && <SavePackage item={release} />}
						/>
					))}
				</ul>
				{!matches.length && <p role="status">{query ? 'No matching releases.' : empty}</p>}
			</main>
		</>
	);
}
