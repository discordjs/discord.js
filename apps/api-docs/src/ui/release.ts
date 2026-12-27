import { packageView } from '@graindoc/client/helpers';
import type { EntryPoint } from '@graindoc/model';
import type { NpmMetadata } from '@graindoc/npm';
import { npmDependencies } from '@graindoc/npm/address';
import { createContext } from 'react';
import type { PackageData } from '../package.functions';
import type { Article, PackageView, Release } from './lib/types';

export const CurrentRelease = createContext<{ release: Release; entryPoint?: EntryPoint } | null>(null);

export type ReleaseReader = Pick<PackageView, 'symbol' | 'previewRows'> & Pick<Release, 'typeView' | 'retryImport'>;

export function createRelease(
	data: PackageData,
	article: Article | undefined,
	{ symbol, previewRows, typeView, retryImport }: ReleaseReader,
) {
	const { metadata, ...id } = data.pkg;
	const info: NpmMetadata | undefined = metadata;
	const view: PackageView = { ...packageView(data, { article, getDeclaration: symbol }), previewRows };
	const dependencies = npmDependencies(id, info?.dependencies ?? {});
	return { release: { id, view, graph: { dependencies }, typeView, retryImport }, details: info?.details ?? {} };
}
