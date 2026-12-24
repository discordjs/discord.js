import type { PackageId } from '@graindoc/model';
import { exactVersion } from './address';

export class RegistryError extends Error {}

export async function releaseFor(id: PackageId) {
	if (exactVersion(id.version, id.ecosystem)) return id;
	const url = `https://registry.npmjs.org/${encodeURIComponent(id.name)}/${encodeURIComponent(id.version)}`;
	let response;
	try {
		response = await fetch(url, {
			signal: AbortSignal.timeout(10_000),
		});
	} catch {
		throw new RegistryError('The npm registry could not be reached. Try an exact version or retry shortly.');
	}
	if (!response.ok) throw new RegistryError(`npm did not find ${id.name}@${id.version}.`);
	const published = (await response.json()) as { name: string; version: string };
	if (published.name !== id.name || !exactVersion(published.version))
		throw new RegistryError('npm returned an invalid package release.');
	return { ...id, version: published.version };
}
