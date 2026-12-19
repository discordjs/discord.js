import type { APIColorPickerComponent } from 'discord-api-types/v10';
import { ComponentType } from 'discord-api-types/v10';
import { ComponentBuilder } from '../Component.js';
import { colorPickerPredicate } from './Assertions.js';

/**
 * A builder that creates API-compatible JSON data for color pickers.
 */
export class ColorPickerBuilder extends ComponentBuilder<APIColorPickerComponent> {
	/**
	 * Creates a new color picker from API data.
	 *
	 * @param data - The API data to create this color picker with
	 * @example
	 * Creating a color picker from an API data object:
	 * ```ts
	 * const colorPicker = new ColorPickerBuilder({
	 * 	custom_id: 'favorite_color',
	 * 	default: 0x5865f2,
	 * });
	 * ```
	 * @example
	 * Creating a color picker using setters and API data:
	 * ```ts
	 * const colorPicker = new ColorPickerBuilder({
	 * 	custom_id: 'favorite_color',
	 * })
	 * 	.setDefaultColor(0x5865f2)
	 * 	.setRequired(false);
	 * ```
	 */
	public constructor(data?: Partial<APIColorPickerComponent>) {
		super({ type: ComponentType.ColorPicker, ...data });
	}

	/**
	 * Sets the custom id of this color picker.
	 *
	 * @param customId - The custom id to use
	 */
	public setCustomId(customId: string) {
		this.data.custom_id = customId;
		return this;
	}

	/**
	 * Sets whether this color picker is required.
	 *
	 * @param required - Whether this color picker is required
	 */
	public setRequired(required = true) {
		this.data.required = required;
		return this;
	}

	/**
	 * Sets the color selected by default.
	 *
	 * @param color - The color to use, as an RGB integer
	 */
	public setDefaultColor(color: number) {
		this.data.default = color;
		return this;
	}

	/**
	 * Clears the color selected by default.
	 */
	public clearDefaultColor() {
		this.data.default = undefined;
		return this;
	}

	/**
	 * {@inheritDoc ComponentBuilder.toJSON}
	 */
	public override toJSON(): APIColorPickerComponent {
		colorPickerPredicate.parse(this.data);
		return {
			...this.data,
		} as APIColorPickerComponent;
	}
}
