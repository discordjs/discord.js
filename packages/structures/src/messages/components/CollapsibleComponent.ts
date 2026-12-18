import type { APICollapsibleComponent } from 'discord-api-types/v10';
import type { Partialize } from '../../utils/types.js';
import { Component } from './Component.js';

/**
 * Represents a collapsible component on a message.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 * @remarks has `CollapsibleItem`s as substructures which need to be instantiated and stored by an extending class using it
 */
export class CollapsibleComponent<Omitted extends keyof APICollapsibleComponent | '' = ''> extends Component<
	APICollapsibleComponent,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each CollapsibleComponent.
	 */
	public static override readonly DataTemplate: Partial<APICollapsibleComponent> = {};

	/**
	 * @param data - The raw data received from the API for the collapsible
	 */
	public constructor(data: Partialize<APICollapsibleComponent, Omitted>) {
		super(data);
	}
}
