import type { APIOverflowMenuGroup } from 'discord-api-types/v10';
import { Structure } from '../../Structure.js';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';

/**
 * Represents a group of menu action items in an overflow menu on a message.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 * @remarks has `MenuActionItemComponent`s as substructures which need to be instantiated and stored by an extending class using it
 */
export class OverflowMenuGroup<Omitted extends keyof APIOverflowMenuGroup | '' = ''> extends Structure<
	APIOverflowMenuGroup,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each OverflowMenuGroup.
	 */
	public static override readonly DataTemplate: Partial<APIOverflowMenuGroup> = {};

	/**
	 * @param data - The raw data received from the API for the overflow menu group
	 */
	public constructor(data: Partialize<APIOverflowMenuGroup, Omitted>) {
		super(data);
	}

	/**
	 * The label of the group
	 */
	public get label() {
		return this[kData].label;
	}
}
