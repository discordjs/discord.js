import { createPackageView } from '@graindoc/crawler';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import type { NpmMetadata } from '@graindoc/npm';
import { npmDependencies } from '@graindoc/npm/address';
import type { PackageData } from '../package.functions';
import type { PackageView } from './lib/types';
export function createRelease(
	{ pkg, exports, declarations }: PackageData,
	loaded: ReadonlyMap<string, ApiSymbol>,
	fetchDeclaration: PackageView['symbol'],
) {
	const { name, version, ecosystem } = pkg;
	const metadata: NpmMetadata | undefined = pkg.metadata;
	const id = { name, version, ecosystem };
	const bindings = Map.groupBy(declarations, (row) => row.symbolId);
	const meta = {
		id,
		language: 'typescript',
		chunks: ['chunks/0000000000000000-0.json'],
		symbols: declarations.map((row) => ({ ...row, chunk: 0 })),
		exports: exports.flatMap(({ path, symbolId, entryPoint, conditions }) =>
			(bindings.get(symbolId) ?? []).map((row) => ({
				path,
				entry_point: { path: entryPoint, conditions },
				target: { absolute: true, target: row.id, kind: row.kind, path: row.path, overload: row.overload },
			})),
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
		...createPackageView(meta, () => Array.from(loaded.values())),
		loaded,
		async symbol(id) {
			return loaded.get(id) ?? fetchDeclaration(id);
		},
	};
	const dependencies = npmDependencies(id, info.dependencies);
	return { release: { id, view, graph: { dependencies } }, details: info.details };
}
