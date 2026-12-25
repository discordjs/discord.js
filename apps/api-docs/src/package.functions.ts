import type { StoredNpmRelease } from '@graindoc/npm/store';
import { createServerFn } from '@tanstack/react-start';
import { cacheRelease, db } from './db.server';
import { releaseQuery, catalogId, validateRelease } from './queries';

export const getPackage = createServerFn({ method: 'GET' })
	.validator(validateRelease)
	.handler(async ({ data: target }) => {
		const result = await releaseQuery(db, catalogId(target)).getPackageIndex();
		if (!result) throw new Error('Unknown package');
		cacheRelease(target.latest);
		return result;
	});

export type PackageData = Awaited<ReturnType<typeof getPackage>> & { stored?: StoredNpmRelease };
