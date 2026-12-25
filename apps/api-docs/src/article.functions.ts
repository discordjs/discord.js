import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { readArticle, readDeclaration } from './article-query';
import { cacheRelease, db } from './db.server';
import { getPreviewRows } from './members';
import { catalogRelease, validateRelease, validateDeclarationId, validatePreview } from './queries';

export const getArticle = createServerFn({ method: 'GET', strict: { output: false } })
	.validator(validateRelease)
	.handler(async ({ data: target }) => {
		const article = await readArticle(catalogRelease(db, target), target.pkg.name, target.selected);
		if (article === undefined) throw notFound();
		if (article === null) return;
		cacheRelease(target.latest);
		return article;
	});

// Grain documentation attributes are JSON, but the model types them as unknown.
const getLinkedDeclaration = createServerFn({ method: 'GET', strict: { output: false } })
	.validator(validateDeclarationId)
	.handler(async ({ data: { href, id } }) => {
		const target = validateRelease(href);
		const declaration = await readDeclaration(catalogRelease(db, target), target.pkg.name, id);
		if (declaration) cacheRelease(target.latest);
		return declaration;
	});

// A page of long declaration IDs can exceed the URL length limit.
const getPreview = createServerFn({ method: 'POST' })
	.validator(validatePreview)
	.handler(({ data: { href, ids } }) => getPreviewRows(catalogRelease(db, validateRelease(href)), ids));

export function serverReader(href: string) {
	return {
		symbol: (id: string) => getLinkedDeclaration({ data: { href, id } }),
		previewRows: (ids: string[]) => getPreview({ data: { href, ids } }),
	};
}
