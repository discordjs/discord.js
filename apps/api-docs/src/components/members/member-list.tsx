import { Declaration, inArray, select } from '@graindoc/aql';
import { DocSection } from '@graindoc/reference/docs-ui';
import { MemberList as MemberRows, type MemberListProps, MemberItem, useMembers } from '@graindoc/reference/members';
import { bindDeclarations, type Reference } from '@graindoc/reference/release';
import { createServerFn } from '@tanstack/react-start';
import { createContext, type ReactNode, use, useState } from 'react';
import { db } from '../../db.server';
import { clientNote } from '../../reference/client-notes';
import { publicDeclarationsQuery, releaseQuery, validateDeclarationIds } from '../../reference/queries';
import { MemberEntry } from './member-entry';
import { MemberFilter } from './member-filter';

const MemberView = createContext<MemberListProps['view'] | null>(null);

interface MemberProviderProps {
	model: Reference;
	href: string;
	children: ReactNode;
}

// Keep the reader above the list's Suspense boundary so retries reuse the same requests.
export function MemberProvider({ model, href, children }: MemberProviderProps) {
	const members = bindDeclarations(model, (ids) => getMemberDetails({ data: { href, ids } }));
	return <MemberView value={members.release.view}>{children}</MemberView>;
}

export function MemberList(props: MemberListProps) {
	const [filter, setFilter] = useState('');
	// External packages already have a browser-side view.
	const view = use(MemberView) ?? props.view;
	const { rows: members, total } = useMembers({ ...props, view }, filter, clientNote);
	return (
		<DocSection
			id="members"
			title="Members"
			count={members.length}
			tools={total > 12 && <MemberFilter value={filter} onChange={setFilter} />}
		>
			<MemberRows className="m-0 list-none divide-y divide-border border-y border-border p-0">
				{members.map((member, index) => (
					<MemberItem key={member.href ?? index}>
						<MemberEntry member={member} />
					</MemberItem>
				))}
			</MemberRows>
			{!members.length && (
				<p role="status" className="event-empty">
					No matching members.
				</p>
			)}
		</DocSection>
	);
}

// Grain supplies the member IDs, including inherited members and candidate overrides.
const getMemberDetails = createServerFn({ method: 'POST' })
	.validator(validateDeclarationIds)
	.handler(async ({ data: { href, ids } }) => {
		const declarations = publicDeclarationsQuery(releaseQuery(href));
		const members = await db.all(
			select({
				id: Declaration.id,
				name: Declaration.name,
				kind: Declaration.kind,
				path: Declaration.path,
				visibility: Declaration.visibility,
				release: Declaration.release,
				signature: Declaration.signature,
				documentation: Declaration.documentation,
			})
				.from(declarations)
				.where(inArray(Declaration.id, ids)),
		);

		// Keep heritage for override detection, and drop the full source and documentation tree.
		return members.map(({ signature, documentation, ...member }) => ({
			...member,
			signature: { text: signature.text, heritage: signature.heritage },
			documentation: { summary: documentation.summary, markdown: documentation.summary ? '' : documentation.markdown },
		}));
	});
