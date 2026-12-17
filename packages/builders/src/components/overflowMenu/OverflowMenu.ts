import type { APIOverflowMenuComponent, APIOverflowMenuGroup } from 'discord-api-types/v10';
import { ComponentType } from 'discord-api-types/v10';
import { normalizeArray, type RestOrArray } from '../../util/normalizeArray.js';
import { resolveBuilder } from '../../util/resolveBuilder.js';
import { ComponentBuilder } from '../Component.js';
import { groupsLengthValidator, overflowMenuPredicate } from './Assertions.js';
import { OverflowMenuGroupBuilder } from './OverflowMenuGroup.js';

/**
 * A builder that creates API-compatible JSON data for overflow menus.
 */
export class OverflowMenuBuilder extends ComponentBuilder<APIOverflowMenuComponent> {
	/**
	 * The groups within this overflow menu.
	 */
	public readonly groups: OverflowMenuGroupBuilder[];

	/**
	 * Creates a new overflow menu from API data.
	 *
	 * @param data - The API data to create this overflow menu with
	 * @example
	 * ```ts
	 * // Creating an overflow menu from an API data object:
	 * const overflowMenu = new OverflowMenuBuilder({
	 * 	groups: [
	 * 		{
	 * 			label: 'Moderation',
	 * 			components: [
	 * 				{
	 * 					type: ComponentType.MenuActionItem,
	 * 					custom_id: 'warn',
	 * 					label: 'Warn',
	 * 				},
	 * 			],
	 * 		},
	 * 	],
	 * });
	 * ```
	 * @example
	 * ```ts
	 * // Creating an overflow menu using setters and API data:
	 * const overflowMenu = new OverflowMenuBuilder({
	 * 	groups: [
	 * 		{
	 * 			label: 'Moderation',
	 * 			components: [
	 * 				{
	 * 					type: ComponentType.MenuActionItem,
	 * 					custom_id: 'warn',
	 * 					label: 'Warn',
	 * 				},
	 * 			],
	 * 		},
	 * 	],
	 * })
	 * .addGroups((group) => group.addComponents(item2, item3));
	 * ```
	 */
	public constructor(data?: Partial<APIOverflowMenuComponent>) {
		const { groups, ...initData } = data ?? {};
		super({ ...initData, type: ComponentType.OverflowMenu });
		this.groups = groups?.map((group) => new OverflowMenuGroupBuilder(group)) ?? [];
	}

	/**
	 * Adds groups to this overflow menu.
	 *
	 * @param groups - The groups to add
	 */
	public addGroups(
		...groups: RestOrArray<
			| APIOverflowMenuGroup
			| OverflowMenuGroupBuilder
			| ((builder: OverflowMenuGroupBuilder) => OverflowMenuGroupBuilder)
		>
	) {
		const normalizedGroups = normalizeArray(groups);
		groupsLengthValidator.parse(this.groups.length + normalizedGroups.length);
		this.groups.push(...normalizedGroups.map((group) => resolveBuilder(group, OverflowMenuGroupBuilder)));
		return this;
	}

	/**
	 * Removes, replaces, or inserts groups for this overflow menu.
	 *
	 * @remarks
	 * This method behaves similarly
	 * to {@link https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Array/splice | Array.prototype.splice()}.
	 * @param index - The index to start removing, replacing or inserting groups
	 * @param deleteCount - The amount of groups to remove
	 * @param groups - The groups to insert
	 */
	public spliceGroups(
		index: number,
		deleteCount: number,
		...groups: RestOrArray<
			| APIOverflowMenuGroup
			| OverflowMenuGroupBuilder
			| ((builder: OverflowMenuGroupBuilder) => OverflowMenuGroupBuilder)
		>
	) {
		const clone = [...this.groups];

		clone.splice(
			index,
			deleteCount,
			...normalizeArray(groups).map((group) => resolveBuilder(group, OverflowMenuGroupBuilder)),
		);

		groupsLengthValidator.parse(clone.length);
		this.groups.splice(0, this.groups.length, ...clone);
		return this;
	}

	/**
	 * {@inheritDoc ComponentBuilder.toJSON}
	 */
	public override toJSON(): APIOverflowMenuComponent {
		const data = {
			...this.data,
			groups: this.groups.map((group) => group.toJSON()),
		};

		overflowMenuPredicate.parse(data);

		return data as APIOverflowMenuComponent;
	}
}
