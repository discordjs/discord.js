import type {
	APIButtonComponentWithCustomId,
	APIMenuActionItemComponentWithCustomId,
	MenuActionItemStyle,
} from 'discord-api-types/v10';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';
import { MenuActionItemComponent, type MenuActionItemDataType } from './MenuActionItemComponent.js';

/**
 * Represents a menu action item causing a message component interaction on a message.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 */
export class InteractiveMenuActionItemComponent<
	Style extends MenuActionItemStyle.Danger | MenuActionItemStyle.Default,
	Omitted extends keyof APIMenuActionItemComponentWithCustomId | '' = '',
> extends MenuActionItemComponent<Style, Omitted> {
	/**
	 * The template used for removing data from the raw data stored for each InteractiveMenuActionItemComponent.
	 */
	public static override readonly DataTemplate: Partial<APIButtonComponentWithCustomId> = {};

	/**
	 * @param data - The raw data received from the API for the interactive button
	 */
	public constructor(data: Partialize<APIMenuActionItemComponentWithCustomId, Omitted>) {
		super(data as MenuActionItemDataType<Style>);
	}

	/**
	 * The custom id to be sent in the interaction when clicked
	 */
	public get customId() {
		return this[kData].custom_id;
	}
}
