import {
	MenuActionItemStyle,
	ButtonStyle,
	ChannelType,
	ComponentType,
	SelectMenuDefaultValueType,
} from 'discord-api-types/v10';
import { z } from 'zod';
import { idPredicate, customIdPredicate, snowflakePredicate } from '../Assertions.js';
import { textInputPredicate } from './textInput/Assertions.js';

export const emojiPredicate = z
	.strictObject({
		id: snowflakePredicate.optional(),
		name: z.string().min(1).max(32).optional(),
		animated: z.boolean().optional(),
	})
	.refine((data) => data.id !== undefined || data.name !== undefined, {
		error: "Either 'id' or 'name' must be provided",
	});

const buttonPredicateBase = z.strictObject({
	id: idPredicate,
	type: z.literal(ComponentType.Button),
	disabled: z.boolean().optional(),
});

const buttonLabelPredicate = z.string().min(1).max(80);

const buttonCustomIdPredicateBase = buttonPredicateBase
	.extend({
		custom_id: customIdPredicate,
		emoji: emojiPredicate.optional(),
		label: buttonLabelPredicate.optional(),
	})
	.refine((data) => data.emoji !== undefined || data.label !== undefined, {
		message: 'Buttons with a custom id must have either an emoji or a label.',
	});

const buttonPrimaryPredicate = buttonCustomIdPredicateBase.safeExtend({ style: z.literal(ButtonStyle.Primary) });
const buttonSecondaryPredicate = buttonCustomIdPredicateBase.safeExtend({ style: z.literal(ButtonStyle.Secondary) });
const buttonSuccessPredicate = buttonCustomIdPredicateBase.safeExtend({ style: z.literal(ButtonStyle.Success) });
const buttonDangerPredicate = buttonCustomIdPredicateBase.safeExtend({ style: z.literal(ButtonStyle.Danger) });

const buttonLinkPredicate = buttonPredicateBase
	.extend({
		style: z.literal(ButtonStyle.Link),
		url: z.url({ protocol: /^(?:https?|discord)$/ }).max(512),
		emoji: emojiPredicate.optional(),
		label: buttonLabelPredicate.optional(),
	})
	.refine((data) => data.emoji !== undefined || data.label !== undefined, {
		message: 'Link buttons must have either an emoji or a label.',
	});

const buttonPremiumPredicate = buttonPredicateBase.extend({
	style: z.literal(ButtonStyle.Premium),
	sku_id: snowflakePredicate,
});

export const buttonPredicate = z.discriminatedUnion('style', [
	buttonLinkPredicate,
	buttonPrimaryPredicate,
	buttonSecondaryPredicate,
	buttonSuccessPredicate,
	buttonDangerPredicate,
	buttonPremiumPredicate,
]);

const selectMenuBasePredicate = z.object({
	id: idPredicate,
	placeholder: z.string().max(150).optional(),
	min_values: z.number().min(0).max(25).optional(),
	max_values: z.number().min(1).max(25).optional(),
	custom_id: customIdPredicate,
	disabled: z.boolean().optional(),
});

export const selectMenuChannelPredicate = selectMenuBasePredicate.extend({
	type: z.literal(ComponentType.ChannelSelect),
	channel_types: z.enum(ChannelType).array().optional(),
	default_values: z
		.object({ id: snowflakePredicate, type: z.literal(SelectMenuDefaultValueType.Channel) })
		.array()
		.max(25)
		.optional(),
}).refine(
	(data) => data.min_values === undefined || data.max_values === undefined || data.min_values <= data.max_values,
	{ error: 'The maximum amount of values must be greater than or equal to the minimum amount of values', path: ['min_values'] },
);

export const selectMenuMentionablePredicate = selectMenuBasePredicate.extend({
	type: z.literal(ComponentType.MentionableSelect),
	default_values: z
		.object({
			id: snowflakePredicate,
			type: z.literal([SelectMenuDefaultValueType.Role, SelectMenuDefaultValueType.User]),
		})
		.array()
		.max(25)
		.optional(),
}).refine(
	(data) => data.min_values === undefined || data.max_values === undefined || data.min_values <= data.max_values,
	{ error: 'The maximum amount of values must be greater than or equal to the minimum amount of values', path: ['min_values'] },
);

export const selectMenuRolePredicate = selectMenuBasePredicate.extend({
	type: z.literal(ComponentType.RoleSelect),
	default_values: z
		.object({ id: snowflakePredicate, type: z.literal(SelectMenuDefaultValueType.Role) })
		.array()
		.max(25)
		.optional(),
}).refine(
	(data) => data.min_values === undefined || data.max_values === undefined || data.min_values <= data.max_values,
	{ error: 'The maximum amount of values must be greater than or equal to the minimum amount of values', path: ['min_values'] },
);

export const selectMenuStringOptionPredicate = z.object({
	label: z.string().min(1).max(100),
	value: z.string().min(1).max(100),
	description: z.string().min(1).max(100).optional(),
	emoji: emojiPredicate.optional(),
	default: z.boolean().optional(),
});

export const selectMenuStringPredicate = selectMenuBasePredicate
	.extend({
		type: z.literal(ComponentType.StringSelect),
		options: selectMenuStringOptionPredicate.array().min(1).max(25),
	})
	.check((ctx) => {
		const addIssue = (name: string, minimum: number) =>
			ctx.issues.push({
				code: 'too_small',
				message: `The number of options must be greater than or equal to ${name}`,
				inclusive: true,
				minimum,
				type: 'number',
				path: ['options'],
				origin: 'number',
				input: minimum,
			});

		if (ctx.value.min_values !== undefined && ctx.value.options.length < ctx.value.min_values) {
			addIssue('min_values', ctx.value.min_values);
		}

		if (
			ctx.value.min_values !== undefined &&
			ctx.value.max_values !== undefined &&
			ctx.value.min_values > ctx.value.max_values
		) {
			ctx.issues.push({
				code: 'too_big',
				message: `The maximum amount of options must be greater than or equal to the minimum amount of options`,
				inclusive: true,
				maximum: ctx.value.max_values,
				type: 'number',
				path: ['min_values'],
				origin: 'number',
				input: ctx.value.min_values,
			});
		}
	});

export const selectMenuUserPredicate = selectMenuBasePredicate.extend({
	type: z.literal(ComponentType.UserSelect),
	default_values: z
		.object({ id: snowflakePredicate, type: z.literal(SelectMenuDefaultValueType.User) })
		.array()
		.max(25)
		.optional(),
}).refine(
	(data) => data.min_values === undefined || data.max_values === undefined || data.min_values <= data.max_values,
	{ error: 'The maximum amount of values must be greater than or equal to the minimum amount of values', path: ['min_values'] },
);

const menuActionItemPredicateBase = z.strictObject({
	id: idPredicate,
	type: z.literal(ComponentType.MenuActionItem),
	label: z.string().min(1).max(80),
	description: z.string().min(1).max(100).optional(),
	emoji: emojiPredicate.optional(),
	disabled: z.boolean().optional(),
});

const menuActionItemCustomIdPredicateBase = menuActionItemPredicateBase.extend({
	custom_id: customIdPredicate,
});

const menuActionItemDefaultPredicate = menuActionItemCustomIdPredicateBase.extend({
	style: z.literal(MenuActionItemStyle.Default),
});
const menuActionItemDangerPredicate = menuActionItemCustomIdPredicateBase.extend({
	style: z.literal(MenuActionItemStyle.Danger),
});

const menuActionItemLinkPredicate = menuActionItemPredicateBase.extend({
	url: z.url({ protocol: /^(?:https?|discord)$/ }).max(512),
	style: z.literal(MenuActionItemStyle.Link),
});

export const menuActionItemPredicate = z.discriminatedUnion('style', [
	menuActionItemDefaultPredicate,
	menuActionItemDangerPredicate,
	menuActionItemLinkPredicate,
]);

export const overflowMenuGroupPredicate = z.object({
	label: z.string().min(1).max(80).optional(),
	components: menuActionItemPredicate.array().min(1).max(8),
});

export const overflowMenuPredicate = z.object({
	id: idPredicate,
	type: z.literal(ComponentType.OverflowMenu),
	groups: overflowMenuGroupPredicate
		.array()
		.min(1)
		.max(8)
		.refine((groups) => groups.reduce((total, group) => total + group.components.length, 0) <= 8, {
			message: 'An overflow menu can have at most 8 items across all groups',
		}),
});

export const actionRowPredicate = z.object({
	id: idPredicate,
	type: z.literal(ComponentType.ActionRow),
	components: z.union([
		z.union([buttonPredicate, overflowMenuPredicate]).array().min(1).max(5),
		z
			.union([
				selectMenuChannelPredicate,
				selectMenuMentionablePredicate,
				selectMenuRolePredicate,
				selectMenuStringPredicate,
				selectMenuUserPredicate,
				textInputPredicate,
			])
			.array()
			.length(1),
	]),
});
