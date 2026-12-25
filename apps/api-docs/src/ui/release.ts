import { createPackageView } from '@graindoc/crawler';
import type { EntryPoint } from '@graindoc/model';
import type { NpmMetadata } from '@graindoc/npm';
import { npmDependencies } from '@graindoc/npm/address';
import { createContext } from 'react';
import type { PackageData } from '../package.functions';
import type { Article, PackageView, Release } from './lib/types';

export const CurrentRelease = createContext<{ release: Release; entryPoint?: EntryPoint } | null>(null);

export function createRelease(
	{ pkg, exports, declarations }: PackageData,
	article: Article | undefined,
	fetchDeclaration: PackageView['symbol'],
) {
	const { name, version, ecosystem } = pkg;
	const metadata: NpmMetadata | undefined = pkg.metadata;
	const id = { name, version, ecosystem };
	const meta = {
		id,
		language: 'typescript',
		chunks: ['chunks/0000000000000000-0.json'],
		symbols: declarations.map((row) => ({ ...row, symbolId: row.symbolId ?? row.id, visibility: 'public', chunk: 0 })),
		exports: exports.flatMap(({ entryPoint, conditions, targets }) =>
			targets.map(({ index, alias }) => {
				const row = declarations[index];
				return {
					path: alias ?? row.path,
					entry_point: { path: entryPoint, conditions },
					target: { absolute: true, target: row.id, kind: row.kind, path: row.path, overload: row.overload },
				};
			}),
		),
		extensions: {
			registry: {
				entry_points: metadata?.points ?? [{ path: '.' }],
				declarations: metadata?.declarations,
				simplified: metadata?.simplified,
			},
		},
	};
	const info = metadata ?? { dependencies: {}, details: {} };
	// Only summaries are needed for navigation. An article supplies its own
	// declarations, and previews can fetch a missing declaration by ID.
	const view: PackageView = {
		...createPackageView(meta, () => (article ? [article.declaration] : [])),
		memberSummaries: new Map(article?.members.map((member) => [member.id, member])),
		async symbol(id) {
			return article?.declaration.id === id ? article.declaration : fetchDeclaration(id);
		},
	};
	const dependencies = npmDependencies(id, info.dependencies);
	return { release: { id, view, graph: { dependencies } }, details: info.details };
}
