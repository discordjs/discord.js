import type { APIRadioGroupOption } from 'discord-api-types/v10';
import { Structure } from '../../Structure.js';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';

/**
 * Represents an option in a radio group component.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 */
export class RadioGroupOption<Omitted extends keyof APIRadioGroupOption | '' = ''> extends Structure<
	APIRadioGroupOption,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each RadioGroupOption.
	 */
	public static override readonly DataTemplate: Partial<APIRadioGroupOption> = {};

	/**
	 * @param data - The raw data received from the API for the radio group option
	 */
	public constructor(data: Partialize<APIRadioGroupOption, Omitted>) {
		super(data);
	}

	/**
	 * Whether this option is selected by default
	 */
	public get default() {
		return this[kData].default;
	}

	/**
	 * An additional description of the option
	 */
	public get description() {
		return this[kData].description;
	}

	/**
	 * The user-facing name of the option
	 */
	public get label() {
		return this[kData].label;
	}

	/**
	 * The dev-defined value of the option
	 */
	public get value() {
		return this[kData].value;
	}
}
