import { ComponentType, TextInputStyle } from 'discord-api-types/v10';
import { z } from 'zod';
import { customIdPredicate, idPredicate } from '../../Assertions.js';
import { createMinMaxIssue } from '../../util/validation.js';

export const textInputPredicate = z
	.object({
		id: idPredicate,
		type: z.literal(ComponentType.TextInput),
		custom_id: customIdPredicate,
		style: z.enum(TextInputStyle),
		min_length: z.number().min(0).max(4_000).optional(),
		max_length: z.number().min(1).max(4_000).optional(),
		placeholder: z.string().max(100).optional(),
		value: z.string().min(0).max(4_000).optional(),
		required: z.boolean().optional(),
	})
	.check((ctx) => {
		const issue = createMinMaxIssue(
			ctx.value.min_length,
			ctx.value.max_length,
			'min_length',
			'The maximum length must be greater than or equal to the minimum length',
		);

		if (issue) {
			ctx.issues.push(issue);
		}
	});
