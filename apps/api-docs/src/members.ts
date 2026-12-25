import { Declaration, Kind, eq, inArray, select, type PackageQuery } from '@graindoc/aql';
import { baseClass } from '@graindoc/crawler';
import type { Database } from '@graindoc/crawler/aql';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { publicDeclarationsQuery } from './queries.ts';
import { memberSummary } from './ui/members/member-summary.ts';

// The UI orders fields before methods. Preserve that order, including missing
// slots, whether the release is in the catalog or in the browser.
export async function getPreviewRows(db: Database, release: PackageQuery, ids: string[]) {
	const query = select({
		id: Declaration.id,
		name: Declaration.name,
		kind: Declaration.kind,
		signature: Declaration.signature,
		source: Declaration.source,
	}).from(publicDeclarationsQuery(release));
	const rows = await db.all(query.where(inArray(Declaration.id, ids)));
	const byId = new Map(rows.map(({ signature, ...row }) => [row.id, { ...row, signature: { text: signature.text } }]));
	return ids.map((id) => byId.get(id));
}

export async function getMembers(db: Database, release: PackageQuery, owner: ApiSymbol) {
	const visible = publicDeclarationsQuery(release);
	const membersQuery = select({
		id: Declaration.id,
		name: Declaration.name,
		kind: Declaration.kind,
		path: Declaration.path,
		visibility: Declaration.visibility,
		release: Declaration.release,
		signature: Declaration.signature,
		documentation: Declaration.documentation,
	}).from(visible);

	const base = baseClass(owner);
	const inheritedIds = owner.inherited_members?.flatMap(({ target }) => target.target ?? []) ?? [];
	if (base) inheritedIds.push(base);

	const directQuery = membersQuery.where(eq(Declaration.parent, owner.id));
	const inheritedQuery = membersQuery.where(inArray(Declaration.id, inheritedIds));

	const [direct, inherited] = await Promise.all([
		db.all(directQuery),
		inheritedIds.length ? db.all(inheritedQuery) : [],
	]);

	const members = new Map([...direct, ...inherited].map((item) => [item.id, item]));
	const names = direct.filter((item) => item.kind === Kind.Method).map((item) => item.name);
	const parents = names.length && base ? await readBases(base) : [];
	if (parents.length) {
		const overrides = membersQuery.where(
			inArray(Declaration.parent, parents),
			eq(Declaration.kind, Kind.Method),
			inArray(Declaration.name, names),
		);
		for (const method of await db.all(overrides)) members.set(method.id, method);
	}

	return [...members.values()].map(({ signature, documentation, ...member }) => ({
		...member,
		signature: { text: signature.text, heritage: signature.heritage },
		documentation: { summary: memberSummary(documentation.summary || documentation.markdown), markdown: '' },
	}));

	// An override can skip the immediate base. Discover the chain once, then
	// fetch matching methods together before React starts reading each row.
	async function readBases(first: string) {
		const parents = new Set<string>();
		let id: string | undefined = first;
		while (id && id !== owner.id && !parents.has(id)) {
			const parent = members.get(id) ?? (await db.get(membersQuery.where(eq(Declaration.id, id))));
			if (parent?.kind !== Kind.Class) break;
			parents.add(id);
			members.set(id, parent);
			id = baseClass(parent);
		}
		return [...parents];
	}
}
