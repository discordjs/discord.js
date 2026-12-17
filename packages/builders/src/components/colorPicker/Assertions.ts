import { s } from '@sapphire/shapeshift';
import { ComponentType } from 'discord-api-types/v10';
import { isValidationEnabled } from '../../util/validation.js';
import { customIdValidator, idValidator } from '../Assertions.js';

export const colorPickerPredicate = s
	.object({
		type: s.literal(ComponentType.ColorPicker),
		custom_id: customIdValidator,
		id: idValidator.optional(),
		required: s.boolean().optional(),
		default: s.number().int().greaterThanOrEqual(0).lessThanOrEqual(0xffffff).optional(),
	})
	.setValidationEnabled(isValidationEnabled);
