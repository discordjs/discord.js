import { validateReferenceHref, validateDeclarationId, validatePreview } from '@graindoc/server/catalog';
import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { site } from './catalog';
import { cacheRelease, db } from './db.server';
import { minimumRelease } from './queries';

export const getArticle = createServerFn({ method: 'GET' })
	.validator(validateReferenceHref)
	.handler(async ({ data: href }) => {
		const target = site.open(db, href, { minimumRelease });
		const article = await target.getArticle();
		if (article === undefined) throw notFound();
		if (article.status === 'ambiguous') return;
		cacheRelease(target.latest);
		return article;
	});

const getLinkedDeclaration = createServerFn({ method: 'GET' })
	.validator(validateDeclarationId)
	.handler(async ({ data: { href, id } }) => {
		const target = site.open(db, href, { minimumRelease });
		const declaration = await target.getDeclaration(id);
		if (declaration) cacheRelease(target.latest);
		return declaration;
	});

// A page of long declaration IDs can exceed the URL length limit.
const getPreview = createServerFn({ method: 'POST' })
	.validator(validatePreview)
	.handler(({ data: { href, ids } }) => site.open(db, href, { minimumRelease }).getPreviews(ids));

export function serverReader(href: string) {
	return {
		symbol: (id: string) => getLinkedDeclaration({ data: { href, id } }),
		previewRows: (ids: string[]) => getPreview({ data: { href, ids } }),
	};
}
