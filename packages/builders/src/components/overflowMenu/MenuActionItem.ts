import {
	ComponentType,
	type APIMenuActionItemComponent,
	type APIMenuActionItemComponentWithCustomId,
	type APIMenuActionItemComponentWithURL,
	type APIMessageComponentEmoji,
	type MenuActionItemStyle,
} from 'discord-api-types/v10';
import { customIdValidator, disabledValidator, emojiValidator, urlValidator } from '../Assertions.js';
import { ComponentBuilder } from '../Component.js';
import {
	descriptionValidator,
	labelValidator,
	menuActionItemPredicate,
	menuActionItemStyleValidator,
} from './Assertions.js';

/**
 * A builder that creates API-compatible JSON data for menu action items.
 */
export class MenuActionItemBuilder extends ComponentBuilder<APIMenuActionItemComponent> {
	/**
	 * Creates a new menu action item from API data.
	 *
	 * @param data - The API data to create this menu action item with
	 * @example
	 * ```ts
	 * // Creating a menu action item from an API data object:
	 * const menuActionItem = new MenuActionItemBuilder({
	 * 	custom_id: 'edit',
	 * 	label: 'Edit',
	 * 	description: 'Change the message',
	 * });
	 * ```
	 * @example
	 * ```ts
	 * // Creating a menu action item using setters and API data:
	 * const menuActionItem = new MenuActionItemBuilder({
	 * 	label: 'Delete',
	 * })
	 * 	.setStyle(MenuActionItemStyle.Danger)
	 * 	.setCustomId('delete');
	 * ```
	 */
	public constructor(data?: Partial<APIMenuActionItemComponent>) {
		super({ ...data, type: ComponentType.MenuActionItem });
	}

	/**
	 * Sets the style of this menu action item.
	 *
	 * @remarks
	 * A menu action item without a style uses the `Default` style.
	 * @param style - The style to use
	 */
	public setStyle(style: MenuActionItemStyle) {
		this.data.style = menuActionItemStyleValidator.parse(style);
		return this;
	}

	/**
	 * Sets the URL for this menu action item.
	 *
	 * @remarks
	 * This method is only available to menu action items using the `Link` style.
	 * Only three types of URL schemes are currently supported: `https://`, `http://`, and `discord://`.
	 * @param url - The URL to use
	 */
	public setURL(url: string) {
		(this.data as Partial<APIMenuActionItemComponentWithURL>).url = urlValidator.parse(url);
		return this;
	}

	/**
	 * Sets the custom id for this menu action item.
	 *
	 * @remarks
	 * This method is only applicable to menu action items that are not using the `Link` style.
	 * @param customId - The custom id to use
	 */
	public setCustomId(customId: string) {
		(this.data as Partial<APIMenuActionItemComponentWithCustomId>).custom_id = customIdValidator.parse(customId);
		return this;
	}

	/**
	 * Sets the label for this menu action item.
	 *
	 * @param label - The label to use
	 */
	public setLabel(label: string) {
		this.data.label = labelValidator.parse(label);
		return this;
	}

	/**
	 * Sets the description for this menu action item.
	 *
	 * @param description - The description to use
	 */
	public setDescription(description: string) {
		this.data.description = descriptionValidator.parse(description);
		return this;
	}

	/**
	 * Clears the description for this menu action item.
	 */
	public clearDescription() {
		this.data.description = undefined;
		return this;
	}

	/**
	 * Sets the emoji to display on this menu action item.
	 *
	 * @param emoji - The emoji to use
	 */
	public setEmoji(emoji: APIMessageComponentEmoji) {
		this.data.emoji = emojiValidator.parse(emoji);
		return this;
	}

	/**
	 * Clears the emoji for this menu action item.
	 */
	public clearEmoji() {
		this.data.emoji = undefined;
		return this;
	}

	/**
	 * Sets whether this menu action item is disabled.
	 *
	 * @param disabled - Whether to disable this menu action item
	 */
	public setDisabled(disabled = true) {
		this.data.disabled = disabledValidator.parse(disabled);
		return this;
	}

	/**
	 * {@inheritDoc ComponentBuilder.toJSON}
	 */
	public override toJSON(): APIMenuActionItemComponent {
		menuActionItemPredicate.parse(this.data);

		return {
			...this.data,
		} as APIMenuActionItemComponent;
	}
}
