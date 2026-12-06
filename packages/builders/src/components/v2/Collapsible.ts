// import { type APICollapsibleComponent, type APICollapsibleItem, ComponentType } from 'discord-api-types/v10';
import { normalizeArray, type RestOrArray } from '../../util/normalizeArray.js';
import { resolveBuilder } from '../../util/resolveBuilder.js';
import { validate } from '../../util/validation.js';
import { ComponentBuilder } from '../Component.js';
import { collapsiblePredicate } from './Assertions.js';
import { CollapsibleItemBuilder } from './CollapsibleItem.js';
import type { APICollapsibleComponent, APICollapsibleItem } from './REMOVEBEFOREMERGE.js';

export interface CollapsibleBuilderData extends Partial<Omit<APICollapsibleComponent, 'items'>> {
	items: CollapsibleItemBuilder[];
}

/**
 * A builder that creates API-compatible JSON data for collapsibles.
 */
export class CollapsibleBuilder extends ComponentBuilder<APICollapsibleComponent> {
	/**
	 * @internal
	 */
	protected readonly data: CollapsibleBuilderData;

	/**
	 * The items in this collapsible.
	 */
	public get items(): readonly CollapsibleItemBuilder[] {
		return this.data.items;
	}

	/**
	 * Creates a new collapsible.
	 *
	 * @param data - The API data to create this collapsible with
	 * @example
	 * Creating a collapsible from an API data object:
	 * ```ts
	 * const collapsible = new CollapsibleBuilder({
	 * 	items: [
	 * 		{
	 * 			description: "Some text here",
	 * 			components: [{
	 * 				type: ComponentType.TextDisplay,
	 * 				content: 'Some more text here',
	 * 			}],
	 * 		},
	 * 	],
	 * });
	 * ```
	 * @example
	 * Creating a collapsible using setters and API data:
	 * ```ts
	 * const collapsible = new CollapsibleBuilder({
	 * 	items: [
	 * 		{
	 * 			description: "title text",
	 * 			components: [{
	 * 				type: ComponentType.TextDisplay,
	 * 				content: 'text inside the collapsible',
	 * 			}],
	 * 		},
	 * 	],
	 * })
	 * 	.addItems(item2, item3);
	 * ```
	 */
	public constructor(data: Partial<APICollapsibleComponent> = {}) {
		super();

		const { items = [], ...rest } = data;

		this.data = {
			...structuredClone(rest),
			items: items.map((item) => new CollapsibleItemBuilder(item)),
			type: 24, // TODO: ComponentType.Collapsible,
		};
	}

	/**
	 * Adds a collapsible item to this collapsible.
	 *
	 * @param input - The items to add
	 */
	public addItems(
		...input: RestOrArray<
			APICollapsibleItem | CollapsibleItemBuilder | ((builder: CollapsibleItemBuilder) => CollapsibleItemBuilder)
		>
	): this {
		const normalized = normalizeArray(input);
		const resolved = normalized.map((item) => resolveBuilder(item, CollapsibleItemBuilder));

		this.data.items.push(...resolved);
		return this;
	}

	/**
	 * Removes, replaces, or inserts media collapsible items for this collapsible.
	 *
	 * @param index - The index to start removing, replacing or inserting items
	 * @param deleteCount - The amount of items to remove
	 * @param items - The items to insert
	 */
	public spliceItems(
		index: number,
		deleteCount: number,
		...items: RestOrArray<
			APICollapsibleItem | CollapsibleItemBuilder | ((builder: CollapsibleItemBuilder) => CollapsibleItemBuilder)
		>
	) {
		const normalized = normalizeArray(items);
		const resolved = normalized.map((item) => resolveBuilder(item, CollapsibleItemBuilder));

		this.data.items.splice(index, deleteCount, ...resolved);
		return this;
	}

	/**
	 * {@inheritDoc ComponentBuilder.toJSON}
	 */
	public override toJSON(validationOverride?: boolean): APICollapsibleComponent {
		const { items, ...rest } = this.data;

		const data = {
			...structuredClone(rest),
			items: items.map((item) => item.toJSON(false)),
		};

		validate(collapsiblePredicate, data, validationOverride);

		return data as APICollapsibleComponent;
	}
}
