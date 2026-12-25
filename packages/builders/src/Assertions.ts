import { Locale } from 'discord-api-types/v10';
import { z } from 'zod';

export const idPredicate = z.int().min(0).max(2_147_483_647).optional();
export const customIdPredicate = z.string().min(1).max(100);
export const snowflakePredicate = z.string().regex(/^(?:0|[1-9]\d*)$/);

export const fileUploadTypesPredicate = z
	.union([z.enum(['audio', 'image', 'video']), z.string().min(2).startsWith('.')])
	.array()
	.max(10);

export const memberPermissionsPredicate = z.coerce.bigint();

/**
 * Creates a predicate for a localization dictionary, whose values follow the same restrictions as the localized field.
 *
 * @param valuePredicate - The predicate of the localized field
 * @internal
 */
export function createLocaleMapPredicate(valuePredicate: z.ZodString) {
	return z.strictObject(
		Object.fromEntries(Object.values(Locale).map((loc) => [loc, valuePredicate.optional()])) as Record<
			Locale,
			z.ZodOptional<z.ZodString>
		>,
	);
}
