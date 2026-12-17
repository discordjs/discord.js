import type { APIOverflowMenuComponent } from 'discord-api-types/v10';
import type { Partialize } from '../../utils/types.js';
import { Component } from './Component.js';

/**
 * Represents an overflow menu component on a message.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 * @remarks has `OverflowMenuGroup`s as substructures which need to be instantiated and stored by an extending class using it
 */
export class OverflowMenuComponent<Omitted extends keyof APIOverflowMenuComponent | '' = ''> extends Component<
	APIOverflowMenuComponent,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each OverflowMenuComponent.
	 */
	public static override readonly DataTemplate: Partial<APIOverflowMenuComponent> = {};

	/**
	 * @param data - The raw data received from the API for the overflow menu
	 */
	public constructor(data: Partialize<APIOverflowMenuComponent, Omitted>) {
		super(data);
	}
}
