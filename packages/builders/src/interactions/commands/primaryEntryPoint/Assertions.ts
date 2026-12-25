import {
	ApplicationCommandType,
	ApplicationIntegrationType,
	EntryPointCommandHandlerType,
	InteractionContextType,
} from 'discord-api-types/v10';
import { z } from 'zod';
import { localeMapPredicate, memberPermissionsPredicate } from '../../../Assertions.js';

const namePredicate = z
	.string()
	.min(1)
	.max(32)
	.refine((val) => val.trim().length > 0, {
		error: 'Must not consist of only whitespace.',
	});

export const primaryEntryPointCommandPredicate = z.object({
	contexts: z.array(z.enum(InteractionContextType)).optional(),
	default_member_permissions: memberPermissionsPredicate.nullish(),
	description: z.string().min(1).max(100).optional(),
	description_localizations: localeMapPredicate.nullish(),
	handler: z.enum(EntryPointCommandHandlerType).optional(),
	integration_types: z.array(z.enum(ApplicationIntegrationType)).optional(),
	name: namePredicate,
	name_localizations: localeMapPredicate.nullish(),
	nsfw: z.boolean().optional(),
	type: z.literal(ApplicationCommandType.PrimaryEntryPoint),
});
