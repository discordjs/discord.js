// oxlint-disable-next-line no-warning-comments -- i'll remove this warning once dapi types gets the change well i mean the whole file is gonna get yeeted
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
