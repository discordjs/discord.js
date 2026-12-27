import type { StoredNpmRelease } from '@graindoc/npm/store';
import { validateReferenceHref } from '@graindoc/server/catalog';
import { createServerFn } from '@tanstack/react-start';
import { site } from './catalog';
import { cacheRelease, db } from './db.server';
import { minimumRelease } from './queries';

export const getPackage = createServerFn({ method: 'GET' })
	.validator(validateReferenceHref)
	.handler(async ({ data: href }) => {
		const target = site.open(db, href, { minimumRelease });
		const result = await target.getPackageIndex();
		if (!result) throw new Error('Unknown package');
		cacheRelease(target.latest);
		return result;
	});

export type PackageData = Awaited<ReturnType<typeof getPackage>> & { stored?: StoredNpmRelease };
