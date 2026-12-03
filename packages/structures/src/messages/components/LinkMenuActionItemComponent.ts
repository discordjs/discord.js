import type { APIMenuActionItemComponentWithURL, MenuActionItemStyle } from 'discord-api-types/v10';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';
import { MenuActionItemComponent } from './MenuActionItemComponent.js';

/**
 * Represents a menu action item linking to an URL on a message.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 */
export class LinkMenuActionItemComponent<
	Omitted extends keyof APIMenuActionItemComponentWithURL | '' = '',
> extends MenuActionItemComponent<MenuActionItemStyle.Link, Omitted> {
	/**
	 * The template used for removing data from the raw data stored for each LinkMenuActionItemComponent.
	 */
	public static override readonly DataTemplate: Partial<APIMenuActionItemComponentWithURL> = {};

	/**
	 * @param data - The raw data received from the API for the link menu action item
	 */
	public constructor(data: Partialize<APIMenuActionItemComponentWithURL, Omitted>) {
		super(data);
	}

	/**
	 * The URL to direct users to when clicked
	 */
	public get url() {
		return this[kData].url;
	}
}
