// import type { APICollapsibleItem } from 'discord-api-types/v10';
import { Structure } from '../../Structure.js';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';
import type { APICollapsibleItem } from './CollapsibleComponent.js';

/**
 * Represents an item in a collapsible on a message.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 * @remarks has `Component`s as substructures which need to be instantiated and stored by an extending class using it
 */
export class CollapsibleItem<Omitted extends keyof APICollapsibleItem | '' = ''> extends Structure<
	APICollapsibleItem,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each CollapsibleItem.
	 */
	public static override readonly DataTemplate: Partial<APICollapsibleItem> = {};

	/**
	 * @param data - The raw data received from the API for the collapsible item
	 */
	public constructor(data: Partialize<APICollapsibleItem, Omitted>) {
		super(data);
	}

	/**
	 * Description text for the collapsible item
	 */
	public get description() {
		return this[kData].description;
	}

	/**
	 * Whether the collapsible item should be expanded
	 */
	public get expanded() {
		return this[kData].expanded;
	}

	/**
	 * The label to be displayed on the collapsible item
	 */
	public get label() {
		return this[kData].label;
	}
}
