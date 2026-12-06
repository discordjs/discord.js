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
