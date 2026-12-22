import type { PackageId } from "@graindoc/model";
import { address, exactVersion } from "./address.ts";
import { registryHeaders } from "./registry-search.ts";

export class RegistryError extends Error {}

export async function releaseFor(id: PackageId) {
  if (exactVersion(id.version, id.ecosystem)) return id;
  if (id.ecosystem !== "npm") {
    const data = await metadata(id).catch(() => null);
    const result =
      id.ecosystem === "cargo"
        ? address(
            data?.crate?.name,
            data?.crate?.max_stable_version ?? data?.crate?.max_version,
            "cargo",
          )
        : address(data?.info?.name, data?.info?.version, "pypi");
    if (!result || !exactVersion(result.version, id.ecosystem))
      throw new RegistryError(
        "Could not find that package or resolve its latest release.",
      );
    return result;
  }
  const url = `https://registry.npmjs.org/${encodeURIComponent(id.name)}/${encodeURIComponent(id.version)}`;
  let response;
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new RegistryError(
      "The npm registry could not be reached. Try an exact version or retry shortly.",
    );
  }
  if (!response.ok)
    throw new RegistryError(`npm did not find ${id.name}@${id.version}.`);
  const published = await response.json() as { name: string; version: string };
  if (published.name !== id.name || !exactVersion(published.version))
    throw new RegistryError("npm returned an invalid package release.");
  return { ...id, version: published.version };
}

export async function metadata(id: PackageId): Promise<any> {
  const suffix =
    id.version === "latest" ? "" : "/" + encodeURIComponent(id.version);
  const url =
    id.ecosystem === "cargo"
      ? "https://crates.io/api/v1/crates/" + id.name + suffix
      : "https://pypi.org/pypi/" + id.name + suffix + "/json";
  const response = await fetch(url, {
    headers: registryHeaders,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new RegistryError("Registry metadata unavailable");
  return response.json();
}
