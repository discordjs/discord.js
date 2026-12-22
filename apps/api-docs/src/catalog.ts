// Primary releases also define which packages support runtime latest resolution.
export const catalog = [
  {
    name: "discord-api-types",
    version: "0.38.62",
    entry: "./v10",
    path: "RESTPutAPIApplicationCommandsResult",
  },
  { name: "discord.js", version: "14.28.1", entry: ".", path: "Client" },
  { name: "@discordjs/builders", version: "1.15.0", entry: ".", path: "SlashCommandBuilder", kind: "class" },
  { name: "@discordjs/rest", version: "2.6.3", entry: ".", path: "REST" },
  { name: "@discordjs/ws", version: "1.2.3", entry: ".", path: "WebSocketManager" },
  { name: "@discordjs/collection", version: "1.5.3", entry: ".", path: "Collection" },
  { name: "@discordjs/formatters", version: "0.6.2", entry: ".", path: "bold" },
  { name: "@discordjs/util", version: "1.2.0", entry: ".", path: "lazy" },
];
// Dependencies can open through Grain without becoming first-party releases.
export function isDiscordPackage(name: string) {
  return name === "discord.js" || name === "discord-api-types" || name.startsWith("@discordjs/");
}

export type Pin = (typeof catalog)[number];
export const pins = [...catalog, { ...catalog.find((p) => p.name === "discord.js")!, version: "14.27.0" }];
export function pinRoute(pkg: Pin) {
  return "/npm/" + pkg.name + "/" + pkg.version;
}
export function pinnedPackage(path: string) {
  return pins.find((pkg) => pinRoute(pkg) === path);
}
export function pinnedAsset(pkg: Pin, compiler = __EXTRACTOR__) {
  return "/pinned/" + compiler + "/" + pkg.name.replace(/^@/, "") + "/" + pkg.version;
}

export function pinnedPack(pkg: Pin) {
  return pinnedAsset(pkg) + ".pack";
}

export function href(name: string, path: string) {
  const kind = catalog.find((p) => p.name === name && p.path === path)?.kind;
  return "/npm/" + name + "?symbol=" + encodeURIComponent(path) + (kind ? "&kind=" + kind : "");
}

export function packKey(pkg: (typeof catalog)[number], integrity?: string) {
  return (
    [
      "v2",
      __EXTRACTOR__,
      pkg.name + "@" + pkg.version,
      ...(integrity ? [encodeURIComponent(integrity)] : []),
      encodeURIComponent(pkg.entry),
    ].join("/") + ".pack"
  );
}
export function packUrl(name: string, key: string) {
  if (key.startsWith("/pinned/")) return key;
  return "/packs/" + encodeURIComponent(name) + "?v=" + encodeURIComponent(key);
}

export const homeReference = href("discord.js", "Client");
