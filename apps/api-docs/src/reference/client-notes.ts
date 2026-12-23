import type { PackageId, Symbol as ApiSymbol } from '@graindoc/model';

export function addClientDescription(pkg: PackageId, declaration: ApiSymbol) {
	// This release publishes an undocumented Client class. Keep upstream
	// comments authoritative when present.
	if (
		pkg.name === 'discord.js' &&
		declaration.kind === 'class' &&
		declaration.name === 'Client' &&
		!declaration.documentation.summary &&
		!declaration.documentation.markdown
	) {
		const summary =
			'The main interface to the Discord API. A client manages the connection to Discord, receives gateway events, and provides access to guilds, channels, and users.';
		declaration.documentation = { summary, markdown: summary };
	}
}

// Short editorial descriptions for Client members without public comments in 14.28.1.
// These belong to the preview only and never enter the extracted API model.
const clientNotes = new Map([
	['constructor', 'Creates a client with the supplied options.'],
	['deleteWebhook', 'Deletes a webhook by ID.'],
	['emit', 'Calls the listeners registered for an event.'],
	['fetchPremiumStickerPacks', 'Fetches the premium sticker packs available on Discord.'],
	['off', 'Removes a listener from an event.'],
	['on', 'Registers a listener that runs each time an event fires.'],
	['once', 'Registers a listener for the next occurrence of an event.'],
	['options', 'The configuration used by this client.'],
	['removeAllListeners', 'Removes listeners for one event or for all events.'],
	['toJSON', 'Returns a JSON representation of the client.'],
	['token', 'The token used to authenticate this client.'],
]);

export function clientNote(pkg: string, version: string, path: string[]) {
	return pkg === 'discord.js' && version === '14.28.1' && path.length === 2 && path[0] === 'Client'
		? clientNotes.get(path[1])
		: undefined;
}
