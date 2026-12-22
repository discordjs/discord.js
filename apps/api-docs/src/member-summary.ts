// Preview only the first paragraph. Keep prose as text, including inline code labels.
export function memberSummary(text: string) {
  const paragraph = text.trim().split(/\n\s*\n|(?:^|\n)\s*@\w/, 1)[0];
  const plain = paragraph
    .replace(/\{@link(?:code|plain)?\s+([^}]+)\}/g, (_, link: string) => link.split("|").at(-1)!.trim())
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const first = plain.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? plain;
  if (first.length <= 155) return first;
  return (
    first
      .slice(0, 152)
      .replace(/\s+\S*$/, "")
      .trimEnd() + "…"
  );
}

// Short editorial descriptions for Client members without public comments in 14.28.1.
// These belong to the preview only and never enter the extracted API model.
const clientNotes = new Map([
  ["constructor", "Creates a client with the supplied options."],
  ["deleteWebhook", "Deletes a webhook by ID."],
  ["emit", "Calls the listeners registered for an event."],
  ["fetchPremiumStickerPacks", "Fetches the premium sticker packs available on Discord."],
  ["off", "Removes a listener from an event."],
  ["on", "Registers a listener that runs each time an event fires."],
  ["once", "Registers a listener for the next occurrence of an event."],
  ["options", "The configuration used by this client."],
  ["removeAllListeners", "Removes listeners for one event or for all events."],
  ["toJSON", "Returns a JSON representation of the client."],
  ["token", "The token used to authenticate this client."],
]);

export function clientNote(pkg: string, version: string, path: string[]) {
  return pkg === "discord.js" && version === "14.28.1" && path.length === 2 && path[0] === "Client"
    ? clientNotes.get(path[1])
    : undefined;
}
