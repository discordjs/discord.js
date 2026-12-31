import type { APICheckboxGroupComponent } from 'discord-api-types/v10';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';
import { Component } from './Component.js';

/**
 * Represents a checkbox group component on a modal.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 * @remarks has `CheckboxGroupOption`s as substructures which need to be instantiated and stored by an extending class using it
 */
export class CheckboxGroupComponent<Omitted extends keyof APICheckboxGroupComponent | '' = ''> extends Component<
	APICheckboxGroupComponent,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each CheckboxGroupComponent.
	 */
	public static override readonly DataTemplate: Partial<APICheckboxGroupComponent> = {};

	/**
	 * @param data - The raw data received from the API for the checkbox group
	 */
	public constructor(data: Partialize<APICheckboxGroupComponent, Omitted>) {
		super(data);
	}

	/**
	 * The custom id to be sent in the interaction when the modal gets submitted
	 */
	public get customId() {
		return this[kData].custom_id;
	}

	/**
	 * The maximum number of options that can be chosen
	 */
	public get maxValues() {
		return this[kData].max_values;
	}

	/**
	 * The minimum number of options that must be chosen
	 */
	public get minValues() {
		return this[kData].min_values;
	}

	/**
	 * Whether the checkbox group requires a selection before submitting the modal
	 */
	public get required() {
		return this[kData].required;
	}
}
