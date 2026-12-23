import { DocSection } from '@graindoc/reference/docs-ui';
import { MemberList as MemberRows, type MemberListProps, MemberItem, useMembers } from '@graindoc/reference/members';
import { useState } from 'react';
import { clientNote } from '../../reference/client-notes';
import { MemberEntry } from './member-entry';
import { MemberFilter } from './member-filter';

export function MemberList(props: MemberListProps) {
	const [filter, setFilter] = useState('');
	const { rows: members, total } = useMembers(props, filter, clientNote);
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
