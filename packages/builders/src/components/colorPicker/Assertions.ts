import { z } from 'zod';
import { customIdPredicate, idPredicate } from '../../Assertions.js';

export const colorPickerPredicate = z.object({
	// oxlint-disable-next-line no-warning-comments -- will remove once dapi types gets the change
	type: z.literal(28), // TODO: ComponentType.ColorPicker
	id: idPredicate,
	custom_id: customIdPredicate,
	required: z.boolean().optional(),
	default: z.int().min(0).max(0xffffff).optional(),
});
