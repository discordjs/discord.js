import type { APIBaseComponent, ComponentType } from 'discord-api-types/v10';

declare module 'discord-api-types/v10' {
	enum ComponentType {
		ColorPicker = 28,
	}
}

// TODO: import from dapi types once the PR for this merges
export interface APIColorPickerComponent extends APIBaseComponent<ComponentType.ColorPicker> {
	custom_id: string;
	required?: boolean;
	default?: number;
}
