import type { APIRadioGroupComponent } from 'discord-api-types/v10';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';
import { Component } from './Component.js';

/**
 * Represents a radio group component on a modal.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 * @remarks has `RadioGroupOption`s as substructures which need to be instantiated and stored by an extending class using it
 */
export class RadioGroupComponent<Omitted extends keyof APIRadioGroupComponent | '' = ''> extends Component<
	APIRadioGroupComponent,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each RadioGroupComponent.
	 */
	public static override readonly DataTemplate: Partial<APIRadioGroupComponent> = {};

	/**
	 * @param data - The raw data received from the API for the radio group
	 */
	public constructor(data: Partialize<APIRadioGroupComponent, Omitted>) {
		super(data);
	}

	/**
	 * The custom id to be sent in the interaction when the modal gets submitted
	 */
	public get customId() {
		return this[kData].custom_id;
	}

	/**
	 * Whether the radio group requires a selection before submitting the modal
	 */
	public get required() {
		return this[kData].required;
	}
}
