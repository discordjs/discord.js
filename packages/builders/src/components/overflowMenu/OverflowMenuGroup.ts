import type { JSONEncodable } from '@discordjs/util';
import type { APIMenuActionItemComponent, APIOverflowMenuGroup } from 'discord-api-types/v10';
import { normalizeArray, type RestOrArray } from '../../util/normalizeArray.js';
import { resolveBuilder } from '../../util/resolveBuilder.js';
import { componentsLengthValidator, labelValidator, overflowMenuGroupPredicate } from './Assertions.js';
import { MenuActionItemBuilder } from './MenuActionItem.js';

/**
 * A builder that creates API-compatible JSON data for overflow menu groups.
 */
export class OverflowMenuGroupBuilder implements JSONEncodable<APIOverflowMenuGroup> {
	/**
	 * The API data associated with this overflow menu group.
	 */
	public readonly data: Partial<Omit<APIOverflowMenuGroup, 'components'>>;

	/**
	 * The menu action items within this overflow menu group.
	 */
	public readonly components: MenuActionItemBuilder[];

	/**
	 * Creates a new overflow menu group from API data.
	 *
	 * @param data - The API data to create this overflow menu group with
	 * @example
	 * Creating an overflow menu group from an API data object:
	 * ```ts
	 * const overflowMenuGroup = new OverflowMenuGroupBuilder({
	 * 	label: 'Moderation',
	 * 	components: [
	 * 		{
	 * 			type: ComponentType.MenuActionItem,
	 * 			custom_id: 'warn',
	 * 			label: 'Warn',
	 * 		},
	 * 	],
	 * });
	 * ```
	 * @example
	 * Creating an overflow menu group using setters and API data:
	 * ```ts
	 * const overflowMenuGroup = new OverflowMenuGroupBuilder({
	 * 	components: [
	 * 		{
	 * 			type: ComponentType.MenuActionItem,
	 * 			custom_id: 'warn',
	 * 			label: 'Warn',
	 * 		},
	 * 	],
	 * })
	 * 	.setLabel('Moderation')
	 * 	.addComponents(item2, item3);
	 * ```
	 */
	public constructor(data?: Partial<APIOverflowMenuGroup>) {
		const { components, ...initData } = data ?? {};
		this.data = initData;
		this.components = components?.map((component) => new MenuActionItemBuilder(component)) ?? [];
	}

	/**
	 * Sets the label for this overflow menu group.
	 *
	 * @param label - The label to use
	 */
	public setLabel(label: string) {
		this.data.label = labelValidator.parse(label);
		return this;
	}

	/**
	 * Clears the label for this overflow menu group.
	 */
	public clearLabel() {
		this.data.label = undefined;
		return this;
	}

	/**
	 * Adds menu action items to this overflow menu group.
	 *
	 * @param components - The menu action items to add
	 */
	public addComponents(
		...components: RestOrArray<
			APIMenuActionItemComponent | MenuActionItemBuilder | ((builder: MenuActionItemBuilder) => MenuActionItemBuilder)
		>
	) {
		const normalizedComponents = normalizeArray(components);
		componentsLengthValidator.parse(this.components.length + normalizedComponents.length);
		this.components.push(...normalizedComponents.map((component) => resolveBuilder(component, MenuActionItemBuilder)));
		return this;
	}

	/**
	 * Removes, replaces, or inserts menu action items for this overflow menu group.
	 *
	 * @remarks
	 * This method behaves similarly
	 * to {@link https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Array/splice | Array.prototype.splice()}.
	 * @param index - The index to start removing, replacing or inserting menu action items
	 * @param deleteCount - The amount of menu action items to remove
	 * @param components - The menu action items to insert
	 */
	public spliceComponents(
		index: number,
		deleteCount: number,
		...components: RestOrArray<
			APIMenuActionItemComponent | MenuActionItemBuilder | ((builder: MenuActionItemBuilder) => MenuActionItemBuilder)
		>
	) {
		const clone = [...this.components];

		clone.splice(
			index,
			deleteCount,
			...normalizeArray(components).map((component) => resolveBuilder(component, MenuActionItemBuilder)),
		);

		componentsLengthValidator.parse(clone.length);
		this.components.splice(0, this.components.length, ...clone);
		return this;
	}

	/**
	 * {@inheritDoc ComponentBuilder.toJSON}
	 */
	public toJSON(): APIOverflowMenuGroup {
		const data = {
			...this.data,
			components: this.components.map((component) => component.toJSON()),
		};

		overflowMenuGroupPredicate.parse(data);

		return data as APIOverflowMenuGroup;
	}
}
