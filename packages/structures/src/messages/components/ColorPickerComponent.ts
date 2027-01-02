import type { APIColorPickerComponent } from 'discord-api-types/v10';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';
import { Component } from './Component.js';

/**
 * Represents a color picker component on a modal.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 */
export class ColorPickerComponent<Omitted extends keyof APIColorPickerComponent | '' = ''> extends Component<
	APIColorPickerComponent,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each ColorPickerComponent.
	 */
	public static override readonly DataTemplate: Partial<APIColorPickerComponent> = {};

	/**
	 * @param data - The raw data received from the API for the color picker component
	 */
	public constructor(data: Partialize<APIColorPickerComponent, Omitted>) {
		super(data);
	}

	/**
	 * The custom id to be sent in the interaction when the modal gets submitted
	 */
	public get customId() {
		return this[kData].custom_id;
	}

	/**
	 * The color that is pre-selected when the modal opens, as an RGB integer
	 */
	public get default() {
		return this[kData].default;
	}

	/**
	 * Whether a color is required to submit the modal
	 */
	public get required() {
		return this[kData].required;
	}
}
