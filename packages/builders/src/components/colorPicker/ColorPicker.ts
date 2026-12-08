import { validate } from '../../util/validation.js';
import { ComponentBuilder } from '../Component.js';
import { colorPickerPredicate } from './Assertions.js';
import type { APIColorPickerComponent } from './REMOVEBEFOREMERGE_ColorPicker.js';

/**
 * A builder that creates API-compatible JSON data for color pickers.
 */
export class ColorPickerBuilder extends ComponentBuilder<APIColorPickerComponent> {
	/**
	 * @internal
	 */
	protected readonly data: Partial<APIColorPickerComponent>;

	/**
	 * Creates a new color picker.
	 *
	 * @param data - The API data to create this color picker with
	 * @example
	 * ```ts
	 * // Creating a color picker from an API data object:
	 * const colorPicker = new ColorPickerBuilder({
	 * 	custom_id: 'favorite_color',
	 * 	default: 0x5865f2,
	 * });
	 * ```
	 * @example
	 * ```ts
	 * // Creating a color picker using setters and API data:
	 * const colorPicker = new ColorPickerBuilder({
	 * 	custom_id: 'favorite_color',
	 * })
	 * 	.setDefaultColor(0x5865f2)
	 * 	.setRequired(false);
	 * ```
	 */
	public constructor(data: Partial<APIColorPickerComponent> = {}) {
		super();
		// oxlint-disable-next-line no-warning-comments -- will remove once dapi types gets the change
		this.data = { ...structuredClone(data), type: 28 }; // TODO: ComponentType.ColorPicker
	}

	/**
	 * Sets the custom id for this color picker.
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
	public toJSON(validationOverride?: boolean): APIColorPickerComponent {
		const clone = structuredClone(this.data);
		validate(colorPickerPredicate, clone, validationOverride);

		return clone as APIColorPickerComponent;
	}
}
