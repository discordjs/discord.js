import type { EntryPoint, Symbol as ApiSymbol } from '@graindoc/model';
import { CodeBlock } from './docs/index';
import { packageLinks } from './lib/links';
import type { Release } from './lib/types';
import { displaySignature } from './lib/typescript-view';

export async function loadSignature(
	release: Release,
	symbol: ApiSymbol,
	entryPoint: EntryPoint | undefined,
	level: number,
) {
	const { view } = release;
	const result = await displaySignature(
		release,
		symbol,
		level < 0 ? 'simplify' : 'expand',
		entryPoint,
		level > 0 ? level : 6,
	);
	if (!result) return;
	const { hrefFor } = packageLinks(release, entryPoint);
	return {
		canExpand: result.canExpand,
		limited: result.limited,
		text: result.text,
		code: (
			<CodeBlock
				signature
				text={result.text}
				expression={view.resolveType(result)}
				hrefFor={hrefFor}
				language="typescript"
			/>
		),
	};
}
