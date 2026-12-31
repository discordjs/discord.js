import type { APICollectibles } from 'discord-api-types/v10';
import { Structure } from '../Structure.js';
import type { Partialize } from '../utils/types.js';

/**
 * Represents the collectibles a User has, excluding avatar decorations and profile effects.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 * @remarks has a substructure `NameplateData` which needs to be instantiated and stored by an extending class using it
 */
export class Collectibles<Omitted extends keyof APICollectibles | '' = ''> extends Structure<APICollectibles, Omitted> {
	/**
	 * The template used for removing data from the raw data stored for each Collectibles
	 */
	public static override readonly DataTemplate: Partial<APICollectibles> = {};

	/**
	 * @param data - The raw data received from the API for the collectibles
	 */
	public constructor(data: Partialize<APICollectibles, Omitted>) {
		super(data);
	}
}
