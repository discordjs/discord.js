import { Declaration, Kind, eq, inArray, on, select, type PackageQuery } from '@graindoc/aql';
import { baseClass } from '@graindoc/crawler';
import type { Database } from '@graindoc/crawler/aql';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { publicDeclarationsQuery } from './queries.ts';
import { memberSummary } from './ui/members/member-summary.ts';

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

	const [direct, inherited, overrides] = await Promise.all([
		db.all(directQuery),
		inheritedIds.length ? db.all(inheritedQuery) : [],
		base ? getOverrides() : [],
	]);

	const members = [...direct, ...inherited, ...overrides];
	return members.map(({ signature, documentation, ...member }) => ({
		...member,
		signature: { text: signature.text, heritage: signature.heritage },
		documentation: { summary: memberSummary(documentation.summary || documentation.markdown), markdown: '' },
	}));

	// Overrides replace inherited entries. Read the matching methods from the base class.
	async function getOverrides() {
		const ownMethods = select({ name: Declaration.name })
			.from(visible)
			.where(eq(Declaration.parent, owner.id), eq(Declaration.kind, Kind.Method));
		const baseMethods = membersQuery.where(eq(Declaration.parent, base), eq(Declaration.kind, Kind.Method));
		const matches = await db.all(ownMethods.innerJoin(baseMethods, on(Declaration.name)));
		return matches.map(({ right }) => right);
	}
}
