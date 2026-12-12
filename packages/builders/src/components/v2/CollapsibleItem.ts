import type { JSONEncodable } from '@discordjs/util';
import type { APICollapsibleItem } from 'discord-api-types/v10';
import { validate } from '../../util/validation.js';
import type { ActionRowBuilder } from '../ActionRow.js';
import { createComponentBuilder } from '../Components.js';
import { collapsibleItemPredicate } from './Assertions.js';
import type { FileBuilder } from './File.js';
import type { MediaGalleryBuilder } from './MediaGallery.js';
import type { SectionBuilder } from './Section.js';
import type { SeparatorBuilder } from './Separator.js';
import type { TextDisplayBuilder } from './TextDisplay.js';

export type CollapsibleItemComponentBuilders =
	| ActionRowBuilder
	| TextDisplayBuilder
	| SectionBuilder
	| MediaGalleryBuilder
	| SeparatorBuilder
	| FileBuilder;

export interface CollapsibleItemBuilderData extends Partial<Omit<APICollapsibleItem, 'components'>> {
	components: CollapsibleItemComponentBuilders[];
}
export class CollapsibleItemBuilder implements JSONEncodable<APICollapsibleItem> {
	/**
	 * @internal
	 */
	private readonly data: CollapsibleItemBuilderData;

	/**
	 * The components within this section.
	 */
	public get components(): readonly CollapsibleItemComponentBuilders[] {
		return this.data.components;
	}

	/**
	 * Creates a new collapsible item.
	 *
	 * @param data - The API data to create this collapsible item with
	 * @example
	 * Creating a collapsible item from an API data object:
	 * ```ts
	 * const item = new CollapsibleItemBuilder({
	 * 	description: "Some text here",
	 * 	components: {
	 * 		type: ComponentType.TextDisplay,
	 * 		content: 'some more text here...',
	 * 	},
	 * });
	 * ```
	 * @example
	 * Creating a collapsible item using setters and API data:
	 * ```ts
	 * const item = new CollapsibleItemBuilder({
	 * 	components: {
	 * 		type: ComponentType.TextDisplay
	 * 		content: 'the content of the item',
	 * 	},
	 * })
	 * 	.setDescription("alt text");
	 * ```
	 */
	public constructor(data: Partial<APICollapsibleItem> = {}) {
		const { components = [], ...rest } = data;

		this.data = {
			...structuredClone(rest),
			components: components.map((component) => createComponentBuilder(component)),
		};
	}

	/**
	 * Sets the description of this collapsible item.
	 *
	 * @param description - The description to use
	 */
	public setDescription(description: string) {
		this.data.description = description;
		return this;
	}

	/**
	 * Clears the description of this collapsible item.
	 */
	public clearDescription() {
		this.data.description = undefined;
		return this;
	}

	/**
	 * Sets the label for this collapsible item.
	 *
	 * @param label - The label to use
	 */
	public setLabel(label: string) {
		this.data.label = label;
		return this;
	}

	/**
	 * Clears the label on this collapsible item.
	 */
	public clearLabel() {
		this.data.label = undefined;
		return this;
	}

	/**
	 * Sets the expanded status of this collapsible item.
	 *
	 * @param spoiler - The expanded status to use
	 */
	public setExpanded(expanded = true) {
		this.data.expanded = expanded;
		return this;
	}

	/**
	 * Transforms this object to its JSON format
	 */
	public toJSON(validationOverride?: boolean): APICollapsibleItem {
		const { components, ...rest } = this.data;

		const data = {
			...structuredClone(rest),
			components: components.map((component) => component.toJSON(false)),
		};
		validate(collapsibleItemPredicate, data, validationOverride);

		return data as APICollapsibleItem;
	}
}
