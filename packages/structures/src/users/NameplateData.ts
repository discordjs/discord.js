import type { APINameplateData } from 'discord-api-types/v10';
import { Structure } from '../Structure.js';
import { kData } from '../utils/symbols.js';
import type { Partialize } from '../utils/types.js';

/**
 * Represents metadata of a nameplate of a User.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 */
export class NameplateData<Omitted extends keyof APINameplateData | '' = ''> extends Structure<
	APINameplateData,
	Omitted
> {
	/**
	 * The template used for removing data from the raw data stored for each NameplateData
	 */
	public static override readonly DataTemplate: Partial<APINameplateData> = {};

	/**
	 * @param data - The raw data received from the API for the nameplate
	 */
	public constructor(data: Partialize<APINameplateData, Omitted>) {
		super(data);
	}

	/**
	 * The id of the SKU this nameplate is part of.
	 */
	public get skuId() {
		return this[kData].sku_id;
	}

	/**
	 * The path to the asset of this nameplate.
	 */
	public get asset() {
		return this[kData].asset;
	}

	/**
	 * The label of this nameplate. Currently unused.
	 */
	public get label() {
		return this[kData].label;
	}

	/**
	 * The background color of this nameplate.
	 */
	public get palette() {
		return this[kData].palette;
	}
}
