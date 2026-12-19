import { ComponentType } from 'discord-api-types/v10';
import { z } from 'zod';
import { customIdPredicate, idPredicate } from '../../Assertions.js';
import { labelPredicate } from '../../components/label/Assertions.js';
import { textInputPredicate } from '../../components/textInput/Assertions.js';
import { textDisplayPredicate } from '../../components/v2/Assertions.js';

const titlePredicate = z.string().min(1).max(45);

export const modalPredicate = z.object({
	title: titlePredicate,
	custom_id: customIdPredicate,
	components: z
		.union([
			z.object({
				id: idPredicate,
				type: z.literal(ComponentType.ActionRow),
				components: textInputPredicate.array().length(1),
			}),
			labelPredicate,
			textDisplayPredicate,
		])
		.array()
		.min(1)
		.max(5),
});
