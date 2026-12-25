import { createServerFn } from '@tanstack/react-start';
import { cacheRelease, db } from './db.server';
import type { StoredSource } from './npm/stored';
import { readPackage } from './package-query';
import { releaseQuery, validateRelease } from './queries';

export const getPackage = createServerFn({ method: 'GET' })
	.validator(validateRelease)
	.handler(async ({ data: target }) => {
		const result = await readPackage(db, releaseQuery(target));
		cacheRelease(target.latest);
		return result;
	});

export type PackageData = Awaited<ReturnType<typeof getPackage>> & { stored?: StoredSource };
