import { Declaration, Kind, eq, inArray, on, select, type PackageQuery } from '@graindoc/aql';
import { baseClass } from '@graindoc/crawler';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { memberSummary } from '@graindoc/reference/members';
import { db } from '../../db.server';
import { publicDeclarationsQuery } from '../../reference/queries';

export async function getMembers(release: PackageQuery, owner: ApiSymbol) {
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

	// An override replaces its inherited entry. Match only the methods declared on both classes.
	const methodNamesQuery = select({ name: Declaration.name })
		.from(visible)
		.where(eq(Declaration.parent, owner.id), eq(Declaration.kind, Kind.Method));
	const baseMethodsQuery = base && membersQuery.where(eq(Declaration.parent, base), eq(Declaration.kind, Kind.Method));

	const [direct, inherited, overrides] = await Promise.all([
		db.all(directQuery),
		inheritedIds.length ? db.all(inheritedQuery) : [],
		baseMethodsQuery ? db.all(methodNamesQuery.innerJoin(baseMethodsQuery, on(Declaration.name))) : [],
	]);

	const members = [...direct, ...inherited, ...overrides.map(({ right }) => right)];
	return members.map(({ signature, documentation, ...member }) => ({
		...member,
		signature: { text: signature.text, heritage: signature.heritage },
		documentation: { summary: memberSummary(documentation.summary || documentation.markdown), markdown: '' },
	}));
}
