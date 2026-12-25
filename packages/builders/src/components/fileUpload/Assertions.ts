import { ComponentType } from 'discord-api-types/v10';
import { z } from 'zod';
import { customIdPredicate, fileUploadTypesPredicate, idPredicate } from '../../Assertions.js';

export const fileUploadPredicate = z.object({
	type: z.literal(ComponentType.FileUpload),
	id: idPredicate,
	custom_id: customIdPredicate,
	min_values: z.int().min(0).max(10).optional(),
	max_values: z.int().min(1).max(10).optional(),
	file_types: fileUploadTypesPredicate.optional(),
	required: z.boolean().optional(),
}).refine(
	(data) => data.min_values === undefined || data.max_values === undefined || data.min_values <= data.max_values,
	{ error: 'The maximum amount of files must be greater than or equal to the minimum amount of files', path: ['min_values'] },
);
