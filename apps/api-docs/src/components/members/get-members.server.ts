import { Declaration, eq, inArray, select, type PackageQuery } from '@graindoc/aql';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { db } from '../../db.server';
import { publicDeclarationsQuery } from '../../reference/queries';

export async function getMembers(release: PackageQuery, owner: ApiSymbol) {
	const members = select({
		id: Declaration.id,
		name: Declaration.name,
		kind: Declaration.kind,
		path: Declaration.path,
		visibility: Declaration.visibility,
		release: Declaration.release,
		signature: Declaration.signature,
		documentation: Declaration.documentation,
	}).from(publicDeclarationsQuery(release));
	const inheritedIds = owner.inherited_members?.flatMap(({ target }) => target.target ?? []) ?? [];
	const [own, inherited] = await Promise.all([
		db.all(members.where(eq(Declaration.parent, owner.id))),
		inheritedIds.length ? db.all(members.where(inArray(Declaration.id, inheritedIds))) : [],
	]);
	return [...own, ...inherited].map(({ signature, documentation, ...member }) => ({
		...member,
		signature: { text: signature.text },
		documentation: { summary: documentation.summary, markdown: documentation.summary ? '' : documentation.markdown },
	}));
}
