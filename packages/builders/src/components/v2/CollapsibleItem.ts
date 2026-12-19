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
import { MediaGalleryBuilder, SectionBuilder } from '../../index.js';
import { normalizeArray, type RestOrArray } from '../../util/normalizeArray.js';
import { resolveBuilder } from '../../util/resolveBuilder.js';
import { isValidationEnabled } from '../../util/validation.js';
import { ActionRowBuilder, type AnyComponentBuilder, type MessageActionRowComponentBuilder } from '../ActionRow.js';
import { ComponentBuilder } from '../Component.js';
import { createComponentBuilder } from '../Components.js';
import {
	collapsibleItemDescriptionPredicate,
	collapsibleItemLabelPredicate,
	expandedPredicate,
	validateComponentArray,
} from './Assertions.js';
import { CollapsibleBuilder } from './Collapsible.js';
import { FileBuilder } from './File.js';
import { SeparatorBuilder } from './Separator.js';
import { TextDisplayBuilder } from './TextDisplay.js';

/**
 * The builders that may be used within a collapsible item.
 */
export type CollapsibleItemComponentBuilder =
	| ActionRowBuilder<AnyComponentBuilder>
	| FileBuilder
	| MediaGalleryBuilder
	| SectionBuilder
	| SeparatorBuilder
	| TextDisplayBuilder;

/**
 * A builder that creates API-compatible JSON data for collapsible items.
 */
export class CollapsibleItemBuilder implements JSONEncodable<APICollapsibleItem> {
	/**
	 * The API data associated with this collapsible item.
	 */
	public readonly data: Partial<Omit<APICollapsibleItem, 'components'>>;

	/**
	 * The components within this collapsible item.
	 */
	public readonly components: CollapsibleItemComponentBuilder[];

	/**
	 * Creates a new collapsible item from API data.
	 *
	 * @param data - The API data to create this collapsible item with
	 * @example
	 * ```ts
	 * // Creating a collapsible item from an API data object:
	 * const item = new CollapsibleItemBuilder({
	 * 	label: 'Details',
	 * 	description: 'Some text here',
	 * 	components: [
	 * 		{
	 * 			type: ComponentType.TextDisplay,
	 * 			content: 'Some more text here',
	 * 		},
	 * 	],
	 * });
	 * ```
	 * @example
	 * ```ts
	 * // Creating a collapsible item using setters and API data:
	 * const item = new CollapsibleItemBuilder({
	 * 	components: [
	 * 		{
	 * 			type: ComponentType.TextDisplay,
	 * 			content: 'The content of the item',
	 * 		},
	 * 	],
	 * })
	 * 	.setLabel('Details')
	 * 	.setDescription('Some text here');
	 * ```
	 */
	public constructor(data?: Partial<APICollapsibleItem>) {
		const { components, ...initData } = data ?? {};
		this.data = initData;
		this.components = (components?.map((component) => createComponentBuilder(component)) ??
			[]) as CollapsibleItemComponentBuilder[];
	}

	/**
	 * Sets the label of this collapsible item.
	 *
	 * @param label - The label to use
	 */
	public setLabel(label: string) {
		this.data.label = collapsibleItemLabelPredicate.parse(label);
		return this;
	}

	/**
	 * Sets the description of this collapsible item.
	 *
	 * @param description - The description to use
	 */
	public setDescription(description: string) {
		this.data.description = collapsibleItemDescriptionPredicate.parse(description);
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
	 * Sets whether this collapsible item is expanded when the message is first displayed.
	 *
	 * @param expanded - Whether to expand this collapsible item
	 */
	public setExpanded(expanded = true) {
		this.data.expanded = expandedPredicate.parse(expanded);
		return this;
	}

	/**
	 * Adds action row components to this collapsible item.
	 *
	 * @param components - The action row components to add
	 */
	public addActionRowComponents<ComponentType extends MessageActionRowComponentBuilder>(
		...components: RestOrArray<
			| ActionRowBuilder<ComponentType>
			| APIActionRowComponent<APIComponentInMessageActionRow>
			| ((builder: ActionRowBuilder<ComponentType>) => ActionRowBuilder<ComponentType>)
		>
	) {
		this.components.push(
			...normalizeArray(components).map((component) => resolveBuilder(component, ActionRowBuilder<ComponentType>)),
		);
		return this;
	}

	/**
	 * Adds file components to this collapsible item.
	 *
	 * @param components - The file components to add
	 */
	public addFileComponents(
		...components: RestOrArray<APIFileComponent | FileBuilder | ((builder: FileBuilder) => FileBuilder)>
	) {
		this.components.push(...normalizeArray(components).map((component) => resolveBuilder(component, FileBuilder)));
		return this;
	}

	/**
	 * Adds media gallery components to this collapsible item.
	 *
	 * @param components - The media gallery components to add
	 */
	public addMediaGalleryComponents(
		...components: RestOrArray<
			APIMediaGalleryComponent | MediaGalleryBuilder | ((builder: MediaGalleryBuilder) => MediaGalleryBuilder)
		>
	) {
		this.components.push(
			...normalizeArray(components).map((component) => resolveBuilder(component, MediaGalleryBuilder)),
		);
		return this;
	}

	/**
	 * Adds section components to this collapsible item.
	 *
	 * @param components - The section components to add
	 */
	public addSectionComponents(
		...components: RestOrArray<APISectionComponent | SectionBuilder | ((builder: SectionBuilder) => SectionBuilder)>
	) {
		this.components.push(...normalizeArray(components).map((component) => resolveBuilder(component, SectionBuilder)));
		return this;
	}

	/**
	 * Adds separator components to this collapsible item.
	 *
	 * @param components - The separator components to add
	 */
	public addSeparatorComponents(
		...components: RestOrArray<
			APISeparatorComponent | SeparatorBuilder | ((builder: SeparatorBuilder) => SeparatorBuilder)
		>
	) {
		this.components.push(...normalizeArray(components).map((component) => resolveBuilder(component, SeparatorBuilder)));
		return this;
	}

	/**
	 * Adds text display components to this collapsible item.
	 *
	 * @param components - The text display components to add
	 */
	public addTextDisplayComponents(
		...components: RestOrArray<
			APITextDisplayComponent | TextDisplayBuilder | ((builder: TextDisplayBuilder) => TextDisplayBuilder)
		>
	) {
		this.components.push(
			...normalizeArray(components).map((component) => resolveBuilder(component, TextDisplayBuilder)),
		);
		return this;
	}

	/**
	 * Removes, replaces, or inserts components for this collapsible item.
	 *
	 * @param index - The index to start removing, replacing or inserting components
	 * @param deleteCount - The amount of components to remove
	 * @param components - The components to insert
	 */
	public spliceComponents(
		index: number,
		deleteCount: number,
		...components: RestOrArray<APIComponentInCollapsibleItem | CollapsibleItemComponentBuilder>
	) {
		this.components.splice(
			index,
			deleteCount,
			...normalizeArray(components).map((component) =>
				component instanceof ComponentBuilder
					? component
					: (createComponentBuilder(component) as CollapsibleItemComponentBuilder),
			),
		);
		return this;
	}

	/**
	 * {@inheritDoc ComponentBuilder.toJSON}
	 */
	public toJSON(): APICollapsibleItem {
		collapsibleItemLabelPredicate.parse(this.data.label);
		if (this.data.description !== undefined) collapsibleItemDescriptionPredicate.parse(this.data.description);
		if (this.data.expanded !== undefined) expandedPredicate.parse(this.data.expanded);
		// a collapsible needs at least one component and is inside a collapsible itself, so only 39 additional components remain
		validateComponentArray(this.components, 1, 39);

		if (isValidationEnabled() && this.components.some((component) => component instanceof CollapsibleBuilder)) {
			throw new RangeError('A collapsible item cannot contain a collapsible.');
		}

		return {
			...this.data,
			components: this.components.map((component) => component.toJSON()),
		} as APICollapsibleItem;
	}
}
