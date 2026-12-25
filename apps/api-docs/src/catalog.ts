import { createReferenceCatalog } from '@graindoc/server/catalog';
import type { Pin as ReferencePin } from '@graindoc/server/paths';

export type Pin = ReferencePin & { path: string };

const discord: Pin = {
	name: 'discord.js',
	version: '14.29.0',
	includeSources: true,
	entry: '.',
	path: 'Client',
};

// Primary releases also define which packages support runtime latest resolution.
export const catalog: Pin[] = [
	discord,
	{
		name: 'discord-api-types',
		version: '0.38.62',
		entry: './v10',
		path: 'RESTPutAPIApplicationCommandsResult',
	},
	{
		name: '@discordjs/builders',
		version: '1.15.0',
		entry: '.',
		path: 'SlashCommandBuilder',
		kind: 'class',
	},
	{ name: '@discordjs/rest', version: '2.6.3', entry: '.', path: 'REST' },
	{ name: '@discordjs/ws', version: '1.2.3', entry: '.', path: 'WebSocketManager' },
	{ name: '@discordjs/collection', version: '1.5.3', entry: '.', path: 'Collection' },
	{ name: '@discordjs/formatters', version: '0.6.2', entry: '.', path: 'bold' },
	{ name: '@discordjs/util', version: '1.2.0', entry: '.', path: 'lazy' },
];
// Dependencies can open through Grain without becoming first-party releases.
export function isDiscordPackage(name: string) {
	return name === 'discord.js' || name === 'discord-api-types' || name.startsWith('@discordjs/');
}

export const pins = [...catalog, { ...discord, version: '14.28.1' }, { ...discord, version: '14.27.0' }];
const reference = createReferenceCatalog({ catalog, pins, home: discord });

// The catalog parses an omitted URL condition as []. AQL treats [] as an
// explicit request for an unconditional entry, so leave it unset at this boundary.
export const site = {
	...reference,
	target(href: string) {
		const result = reference.target(href);
		const point = result.selected.entryPoint;
		if (point?.conditions?.length === 0) result.selected.entryPoint = { path: point.path };
		return result;
	},
};
