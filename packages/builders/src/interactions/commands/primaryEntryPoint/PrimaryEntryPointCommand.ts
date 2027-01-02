import {
	ApplicationCommandType,
	type EntryPointCommandHandlerType,
	type RESTPostAPIPrimaryEntryPointApplicationCommandJSONBody,
} from 'discord-api-types/v10';
import { Mixin } from 'ts-mixer';
import { validate } from '../../../util/validation.js';
import type { CommandData } from '../Command.js';
import { CommandBuilder } from '../Command.js';
import type { SharedNameAndDescriptionData } from '../SharedNameAndDescription.js';
import { SharedNameAndDescription } from '../SharedNameAndDescription.js';
import { primaryEntryPointCommandPredicate } from './Assertions.js';

/**
 * A builder that creates API-compatible JSON data for primary entry point commands.
 *
 * @remarks
 * Primary entry point commands can only be registered globally, and an application can only have one.
 * @mixes {@link CommandBuilder}\<{@link discord-api-types/v10#(RESTPostAPIPrimaryEntryPointApplicationCommandJSONBody:interface)}\>
 * @mixes {@link SharedNameAndDescription}
 */
export class PrimaryEntryPointCommandBuilder extends Mixin(
	CommandBuilder<RESTPostAPIPrimaryEntryPointApplicationCommandJSONBody>,
	SharedNameAndDescription,
) {
	/**
	 * The API data associated with this primary entry point command.
	 *
	 * @internal
	 */
	protected override readonly data: CommandData &
		Partial<Pick<RESTPostAPIPrimaryEntryPointApplicationCommandJSONBody, 'handler'>> &
		SharedNameAndDescriptionData;

	/**
	 * Creates a new primary entry point command.
	 *
	 * @param data - The API data to create this primary entry point command with
	 */
	public constructor(data: Partial<RESTPostAPIPrimaryEntryPointApplicationCommandJSONBody> = {}) {
		super();
		this.data = structuredClone(data);
	}

	/**
	 * Sets the handler of this command.
	 *
	 * @remarks
	 * This determines whether the interaction is handled by the application or by Discord launching the activity.
	 * @param handler - The handler to use
	 */
	public setHandler(handler: EntryPointCommandHandlerType) {
		this.data.handler = handler;
		return this;
	}

	/**
	 * Clears the handler of this command.
	 */
	public clearHandler() {
		this.data.handler = undefined;
		return this;
	}

	/**
	 * {@inheritDoc CommandBuilder.toJSON}
	 */
	public override toJSON(validationOverride?: boolean): RESTPostAPIPrimaryEntryPointApplicationCommandJSONBody {
		const data = { ...structuredClone(this.data), type: ApplicationCommandType.PrimaryEntryPoint };
		validate(primaryEntryPointCommandPredicate, data, validationOverride);

		return data as RESTPostAPIPrimaryEntryPointApplicationCommandJSONBody;
	}
}
