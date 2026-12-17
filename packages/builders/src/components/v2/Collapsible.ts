import type { APICollapsibleComponent, APICollapsibleItem } from 'discord-api-types/v10';
import { ComponentType } from 'discord-api-types/v10';
import { normalizeArray, type RestOrArray } from '../../util/normalizeArray.js';
import { resolveBuilder } from '../../util/resolveBuilder.js';
import { ComponentBuilder } from '../Component.js';
import { assertReturnOfBuilder, validateComponentArray } from './Assertions.js';
import { CollapsibleItemBuilder } from './CollapsibleItem.js';

/**
 * A builder that creates API-compatible JSON data for collapsibles.
 */
export class CollapsibleBuilder extends ComponentBuilder<APICollapsibleComponent> {
	/**
	 * The items within this collapsible.
	 */
	public readonly items: CollapsibleItemBuilder[];

	/**
	 * Creates a new collapsible from API data.
	 *
	 * @param data - The API data to create this collapsible with
	 * @example
	 * ```ts
	 * // Creating a collapsible from an API data object:
	 * const collapsible = new CollapsibleBuilder({
	 * 	items: [
	 * 		{
	 * 			label: 'Details',
	 * 			description: 'Some text here',
	 * 			components: [
	 * 				{
	 * 					type: ComponentType.TextDisplay,
	 * 					content: 'Some more text here',
	 * 				},
	 * 			],
	 * 		},
	 * 	],
	 * });
	 * ```
	 * @example
	 * ```ts
	 * // Creating a collapsible using setters and API data:
	 * const collapsible = new CollapsibleBuilder({
	 * 	items: [
	 * 		{
	 * 			label: 'Details',
	 * 			components: [
	 * 				{
	 * 					type: ComponentType.TextDisplay,
	 * 					content: 'Text inside the collapsible',
	 * 				},
	 * 			],
	 * 		},
	 * 	],
	 * })
	 * .addItems(item2, item3);
	 * ```
	 */
	public constructor(data?: Partial<APICollapsibleComponent>) {
		const { items, ...initData } = data ?? {};
		super({ ...initData, type: ComponentType.Collapsible });
		this.items = items?.map((item) => new CollapsibleItemBuilder(item)) ?? [];
	}

	/**
	 * Adds items to this collapsible.
	 *
	 * @param items - The items to add
	 */
	public addItems(
		...items: RestOrArray<
			APICollapsibleItem | CollapsibleItemBuilder | ((builder: CollapsibleItemBuilder) => CollapsibleItemBuilder)
		>
	) {
		this.items.push(
			...normalizeArray(items).map((input) => {
				const result = resolveBuilder(input, CollapsibleItemBuilder);

				assertReturnOfBuilder(result, CollapsibleItemBuilder);
				return result;
			}),
		);
		return this;
	}

	/**
	 * Removes, replaces, or inserts items for this collapsible.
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
		this.items.splice(
			index,
			deleteCount,
			...normalizeArray(items).map((input) => {
				const result = resolveBuilder(input, CollapsibleItemBuilder);

				assertReturnOfBuilder(result, CollapsibleItemBuilder);
				return result;
			}),
		);
		return this;
	}

	/**
	 * {@inheritDoc ComponentBuilder.toJSON}
	 */
	public override toJSON(): APICollapsibleComponent {
		validateComponentArray(this.items, 1, 10, CollapsibleItemBuilder);

		return {
			...this.data,
			items: this.items.map((item) => item.toJSON()),
		} as APICollapsibleComponent;
	}
}
