import type { APIUserPrimaryGuild } from 'discord-api-types/v10';
import { Structure } from '../Structure.js';
import { kData } from '../utils/symbols.js';
import type { Partialize } from '../utils/types.js';

/**
 * Represents the primary guild of a User.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 */
export class UserPrimaryGuild<Omitted extends keyof APIUserPrimaryGuild | '' = ''> extends Structure<
	APIUserPrimaryGuild,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each UserPrimaryGuild
	 */
	public static override readonly DataTemplate: Partial<APIUserPrimaryGuild> = {};

	/**
	 * @param data - The raw data received from the API for the primary guild
	 */
	public constructor(data: Partialize<APIUserPrimaryGuild, Omitted>) {
		super(data);
	}

	/**
	 * The id of the user's primary guild
	 */
	public get identityGuildId() {
		return this[kData].identity_guild_id;
	}

	/**
	 * Whether the user is displaying the primary guild's server tag
	 *
	 * @remarks This is `null` if the system cleared the identity, e.g. because the guild no longer supports tags,
	 * and `false` if the user manually removed their tag
	 */
	public get identityEnabled() {
		return this[kData].identity_enabled;
	}

	/**
	 * The text of the user's server tag, limited to 4 characters
	 */
	public get tag() {
		return this[kData].tag;
	}

	/**
	 * The server tag badge hash
	 */
	public get badge() {
		return this[kData].badge;
	}
}
