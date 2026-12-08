// TODO: import from discord-api-types once the PR for this merges

declare module 'discord-api-types/v10' {
	interface APIThumbnailComponent {
		size?: ThumbnailSize;
	}
}

export enum ThumbnailSize {
	LargeResponsive,
	Large,
	MediumResponsive,
	Medium,
	Small,
}
