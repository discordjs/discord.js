import type { JSONEncodable } from '@discordjs/util';
import type {
	APIActionRowComponent,
	APICollapsibleItem,
	APIComponentInCollapsibleItem,
	APIComponentInMessageActionRow,
	APIFileComponent,
	APIMediaGalleryComponent,
	APISectionComponent,
	APISeparatorComponent,
	APITextDisplayComponent,
} from 'discord-api-types/v10';
import { normalizeArray, type RestOrArray } from '../../util/normalizeArray.js';
import { resolveBuilder } from '../../util/resolveBuilder.js';
import { validate } from '../../util/validation.js';
import { ActionRowBuilder } from '../ActionRow.js';
import { ComponentBuilder } from '../Component.js';
import { createComponentBuilder } from '../Components.js';
import { collapsibleItemPredicate } from './Assertions.js';
import { FileBuilder } from './File.js';
import { MediaGalleryBuilder } from './MediaGallery.js';
import { SectionBuilder } from './Section.js';
import { SeparatorBuilder } from './Separator.js';
import { TextDisplayBuilder } from './TextDisplay.js';

export type CollapsibleItemComponentBuilders =
	| ActionRowBuilder
	| FileBuilder
	| MediaGalleryBuilder
	| SectionBuilder
	| SeparatorBuilder
	| TextDisplayBuilder;

export interface CollapsibleItemBuilderData extends Partial<Omit<APICollapsibleItem, 'components'>> {
	components: CollapsibleItemComponentBuilders[];
}

/**
 * A builder that creates API-compatible JSON data for collapsible items.
 */
export class CollapsibleItemBuilder implements JSONEncodable<APICollapsibleItem> {
	/**
	 * @internal
	 */
	private readonly data: CollapsibleItemBuilderData;

	/**
	 * The components within this collapsible item.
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
	 * 	label: 'Details',
	 * 	description: 'Some text here',
	 * 	components: [
	 * 		{
	 * 			type: ComponentType.TextDisplay,
	 * 			content: 'some more text here...',
	 * 		},
	 * 	],
	 * });
	 * ```
	 * @example
	 * Creating a collapsible item using setters and API data:
	 * ```ts
	 * const item = new CollapsibleItemBuilder({
	 * 	components: [
	 * 		{
	 * 			type: ComponentType.TextDisplay,
	 * 			content: 'the content of the item',
	 * 		},
	 * 	],
	 * })
	 * 	.setLabel('Details')
	 * 	.setDescription('Some text here');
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
	 * Sets the expanded status of this collapsible item.
	 *
	 * @param expanded - The expanded status to use
	 */
	public setExpanded(expanded = true) {
		this.data.expanded = expanded;
		return this;
	}

	/**
	 * Adds action row components to this collapsible item.
	 *
	 * @param input - The action rows to add
	 */
	public addActionRowComponents(
		...input: RestOrArray<
			| ActionRowBuilder
			| APIActionRowComponent<APIComponentInMessageActionRow>
			| ((builder: ActionRowBuilder) => ActionRowBuilder)
		>
	): this {
		const normalized = normalizeArray(input);
		const resolved = normalized.map((component) => resolveBuilder(component, ActionRowBuilder));

		this.data.components.push(...resolved);
		return this;
	}

	/**
	 * Adds file components to this collapsible item.
	 *
	 * @param input - The file components to add
	 */
	public addFileComponents(
		...input: RestOrArray<APIFileComponent | FileBuilder | ((builder: FileBuilder) => FileBuilder)>
	): this {
		const normalized = normalizeArray(input);
		const resolved = normalized.map((component) => resolveBuilder(component, FileBuilder));

		this.data.components.push(...resolved);
		return this;
	}

	/**
	 * Adds media gallery components to this collapsible item.
	 *
	 * @param input - The media gallery components to add
	 */
	public addMediaGalleryComponents(
		...input: RestOrArray<
			APIMediaGalleryComponent | MediaGalleryBuilder | ((builder: MediaGalleryBuilder) => MediaGalleryBuilder)
		>
	): this {
		const normalized = normalizeArray(input);
		const resolved = normalized.map((component) => resolveBuilder(component, MediaGalleryBuilder));

		this.data.components.push(...resolved);
		return this;
	}

	/**
	 * Adds section components to this collapsible item.
	 *
	 * @param input - The section components to add
	 */
	public addSectionComponents(
		...input: RestOrArray<APISectionComponent | SectionBuilder | ((builder: SectionBuilder) => SectionBuilder)>
	): this {
		const normalized = normalizeArray(input);
		const resolved = normalized.map((component) => resolveBuilder(component, SectionBuilder));

		this.data.components.push(...resolved);
		return this;
	}

	/**
	 * Adds separator components to this collapsible item.
	 *
	 * @param input - The separator components to add
	 */
	public addSeparatorComponents(
		...input: RestOrArray<APISeparatorComponent | SeparatorBuilder | ((builder: SeparatorBuilder) => SeparatorBuilder)>
	): this {
		const normalized = normalizeArray(input);
		const resolved = normalized.map((component) => resolveBuilder(component, SeparatorBuilder));

		this.data.components.push(...resolved);
		return this;
	}

	/**
	 * Adds text display components to this collapsible item.
	 *
	 * @param input - The text display components to add
	 */
	public addTextDisplayComponents(
		...input: RestOrArray<
			APITextDisplayComponent | TextDisplayBuilder | ((builder: TextDisplayBuilder) => TextDisplayBuilder)
		>
	): this {
		const normalized = normalizeArray(input);
		const resolved = normalized.map((component) => resolveBuilder(component, TextDisplayBuilder));

		this.data.components.push(...resolved);
		return this;
	}

	/**
	 * Removes, replaces, or inserts components for this collapsible item.
	 *
	 * @remarks
	 * This method behaves similarly
	 * to {@link https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Array/splice | Array.prototype.splice()}.
	 * @param index - The index to start at
	 * @param deleteCount - The number of components to remove
	 * @param components - The replacing component objects
	 */
	public spliceComponents(
		index: number,
		deleteCount: number,
		...components: RestOrArray<APIComponentInCollapsibleItem | CollapsibleItemComponentBuilders>
	): this {
		const normalized = normalizeArray(components);
		const resolved = normalized.map((component) =>
			component instanceof ComponentBuilder ? component : createComponentBuilder(component),
		);

		this.data.components.splice(index, deleteCount, ...resolved);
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
