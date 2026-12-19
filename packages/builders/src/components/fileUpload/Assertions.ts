import { ComponentType } from 'discord-api-types/v10';
import { z } from 'zod';
import { customIdPredicate, fileUploadTypesPredicate, idPredicate } from '../../Assertions.js';
import { createMinMaxIssue } from '../../util/validation.js';

export const fileUploadPredicate = z
	.object({
		type: z.literal(ComponentType.FileUpload),
		id: idPredicate,
		custom_id: customIdPredicate,
		min_values: z.int().min(0).max(10).optional(),
		max_values: z.int().min(1).max(10).optional(),
		file_types: fileUploadTypesPredicate.optional(),
		required: z.boolean().optional(),
	})
	.check((ctx) => {
		const issue = createMinMaxIssue(
			ctx.value.min_values,
			ctx.value.max_values,
			'min_values',
			'The maximum number of file uploads must be greater than or equal to the minimum number of file uploads',
		);

		if (issue) {
			ctx.issues.push(issue);
		}
	});
