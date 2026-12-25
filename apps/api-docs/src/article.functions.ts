import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { readArticle, readDeclaration } from './article-query';
import { cacheRelease, db } from './db.server';
import { releaseQuery, validateRelease, validateDeclarationId } from './queries';

export const getArticle = createServerFn({ method: 'GET', strict: { output: false } })
	.validator(validateRelease)
	.handler(async ({ data: target }) => {
		const article = await readArticle(db, releaseQuery(target), target.selected);
		if (article === undefined) throw notFound();
		if (article === null) return;
		cacheRelease(target.latest);
		return article;
	});

// Grain documentation attributes are JSON, but the model types them as unknown.
export const getLinkedDeclaration = createServerFn({ method: 'GET', strict: { output: false } })
	.validator(validateDeclarationId)
	.handler(async ({ data: { href, id } }) => {
		const target = validateRelease(href);
		const declaration = await readDeclaration(db, releaseQuery(target), id);
		if (declaration) cacheRelease(target.latest);
		return declaration;
	});
