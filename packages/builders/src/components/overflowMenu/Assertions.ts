import { Result, s } from '@sapphire/shapeshift';
import { ComponentType, MenuActionItemStyle } from 'discord-api-types/v10';
import { isValidationEnabled } from '../../util/validation.js';
import { customIdValidator, disabledValidator, emojiValidator, idValidator, urlValidator } from '../Assertions.js';

export const menuActionItemStyleValidator = s.nativeEnum(MenuActionItemStyle).setValidationEnabled(isValidationEnabled);

export const labelValidator = s
	.string()
	.lengthGreaterThanOrEqual(1)
	.lengthLessThanOrEqual(80)
	.setValidationEnabled(isValidationEnabled);

export const descriptionValidator = s
	.string()
	.lengthGreaterThanOrEqual(1)
	.lengthLessThanOrEqual(100)
	.setValidationEnabled(isValidationEnabled);

export const menuActionItemPredicate = s
	.object({
		type: s.literal(ComponentType.MenuActionItem),
		id: idValidator.optional(),
		style: menuActionItemStyleValidator.optional(),
		label: labelValidator,
		description: descriptionValidator.optional(),
		emoji: emojiValidator.optional(),
		disabled: disabledValidator.optional(),
		custom_id: customIdValidator.optional(),
		url: urlValidator.optional(),
	})
	.reshape((data) => {
		if (data.style === MenuActionItemStyle.Link) {
			if (data.url === undefined) {
				return Result.err(new RangeError('Link menu action items must have a URL.'));
			}

			if (data.custom_id !== undefined) {
				return Result.err(new RangeError('Link menu action items cannot have a custom id.'));
			}
		} else {
			if (data.custom_id === undefined) {
				return Result.err(new RangeError('Non-link menu action items must have a custom id.'));
			}

			if (data.url !== undefined) {
				return Result.err(new RangeError('Non-link menu action items cannot have a URL.'));
			}
		}

		return Result.ok(data);
	})
	.setValidationEnabled(isValidationEnabled);

export const componentsLengthValidator = s
	.number()
	.int()
	.greaterThanOrEqual(0)
	.lessThanOrEqual(8)
	.setValidationEnabled(isValidationEnabled);

export const overflowMenuGroupPredicate = s
	.object({
		label: labelValidator.optional(),
		components: s.array(menuActionItemPredicate).lengthGreaterThanOrEqual(1).lengthLessThanOrEqual(8),
	})
	.setValidationEnabled(isValidationEnabled);

export const groupsLengthValidator = s
	.number()
	.int()
	.greaterThanOrEqual(0)
	.lessThanOrEqual(8)
	.setValidationEnabled(isValidationEnabled);

export const overflowMenuPredicate = s
	.object({
		type: s.literal(ComponentType.OverflowMenu),
		id: idValidator.optional(),
		groups: s.array(overflowMenuGroupPredicate).lengthGreaterThanOrEqual(1).lengthLessThanOrEqual(8),
	})
	.reshape((data) => {
		const itemCount = data.groups.reduce((total, group) => total + group.components.length, 0);

		if (itemCount > 8) {
			return Result.err(new RangeError('An overflow menu can have at most 8 items across all groups.'));
		}

		return Result.ok(data);
	})
	.setValidationEnabled(isValidationEnabled);
