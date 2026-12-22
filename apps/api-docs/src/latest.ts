import { catalog } from "./catalog.ts";

export function latestPackage(path: string) {
  if (path === "/") return catalog.find((p) => p.name === "discord.js");
  return catalog.find((p) => path === "/npm/" + p.name || path === "/npm/" + p.name + "/latest");
}
