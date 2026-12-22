import type { Decorate } from "@graindoc/reference/release";
export const decorate: Decorate = (id, row) => {
  // This release publishes an undocumented Client class. Keep upstream
  // comments authoritative when present.
  if (
    id.name === "discord.js" &&
    row.kind === "class" &&
    row.name === "Client" &&
    !row.documentation.summary &&
    !row.documentation.markdown
  ) {
    const summary =
      "The main interface to the Discord API. A client manages the connection to Discord, receives gateway events, and provides access to guilds, channels, and users.";
    row.documentation = { summary, markdown: summary };
  }
};
