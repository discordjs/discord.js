import type {
	APIMenuActionItemComponent,
	APIMenuActionItemComponentWithCustomId,
	MenuActionItemStyle,
} from 'discord-api-types/v10';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';
import { Component } from './Component.js';

/**
 * The data stored by a {@link MenuActionItemComponent} structure based on its {@link (MenuActionItemComponent:class)."style"} property.
 */
export type MenuActionItemDataType<Style extends MenuActionItemStyle> = Style extends
	| MenuActionItemStyle.Danger
	| MenuActionItemStyle.Default
	? APIMenuActionItemComponentWithCustomId
	: Extract<APIMenuActionItemComponent, { style: Style }>;

/**
 * Base class for all menu action items on a message.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 * @remarks has a substructure `ComponentEmoji` which needs to be instantiated and stored by an extending class using it
 */
export abstract class MenuActionItemComponent<
	Style extends MenuActionItemStyle,
	Omitted extends keyof MenuActionItemDataType<Style> | '' = '',
> extends Component<MenuActionItemDataType<Style>, Omitted> {
	/**
	 * @param data - The raw data received from the API for the menu action item
	 */
	public constructor(data: Partialize<MenuActionItemDataType<Style>, Omitted>) {
		super(data);
	}

	/**
	 * The style of the menu action item
	 */
	public get style() {
		return this[kData].style;
	}

	/**
	 * The status of the menu action item
	 */
	public get disabled() {
		return typeof this[kData].disabled === 'boolean' ? this[kData].disabled : null;
	}

	/**
	 * An additional description of the menu action item
	 */
	public get description() {
		return this[kData].description;
	}

	/**
	 * The label to be displayed on the menu action item
	 */
	public get label() {
		return this[kData].label;
	}
}
