// import type { APICollapsibleComponent } from 'discord-api-types/v10';
import type {
	APIActionRowComponent,
	APIBaseComponent,
	APIComponentInMessageActionRow,
	APIFileComponent,
	APIMediaGalleryComponent,
	APISectionComponent,
	APISeparatorComponent,
	APITextDisplayComponent,
	ComponentType,
} from 'discord-api-types/v10';
import type { Partialize } from '../../utils/types.js';
import { Component } from './Component.js';

declare module 'discord-api-types/v10' {
	enum ComponentType {
		Collapsible = 24,
	}
}
export interface APICollapsibleComponent extends APIBaseComponent<ComponentType.Collapsible> {
	items: APICollapsibleItem[];
}

export interface APICollapsibleItem {
	label: string;
	description?: string;
	components: (
		| APIActionRowComponent<APIComponentInMessageActionRow>
		| APITextDisplayComponent
		| APISectionComponent
		| APIMediaGalleryComponent
		| APISeparatorComponent
		| APIFileComponent
	)[];
	expanded?: boolean;
} // TODO: import from discord-api-types instead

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
