import type { APICheckboxComponent } from 'discord-api-types/v10';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';
import { Component } from './Component.js';

/**
 * Represents a checkbox component on a modal.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 */
export class CheckboxComponent<Omitted extends keyof APICheckboxComponent | '' = ''> extends Component<
	APICheckboxComponent,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each CheckboxComponent.
	 */
	public static override readonly DataTemplate: Partial<APICheckboxComponent> = {};

	/**
	 * @param data - The raw data received from the API for the checkbox
	 */
	public constructor(data: Partialize<APICheckboxComponent, Omitted>) {
		super(data);
	}

	/**
	 * The custom id to be sent in the interaction when the modal gets submitted
	 */
	public get customId() {
		return this[kData].custom_id;
	}

	/**
	 * Whether the checkbox is selected by default
	 */
	public get default() {
		return this[kData].default;
	}
}
