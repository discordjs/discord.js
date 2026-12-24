import type { FragmentExport } from '@graindoc/crawler';
import type { Symbol } from '@graindoc/model';
import { DocSection } from '../docs/doc-section';
import type { ReferenceProps, RouteHref } from '../lib/types';
import { useMembers } from './member-data';

export interface MemberListProps extends ReferenceProps {
	entries: FragmentExport[];
	owner: Symbol;
	href: RouteHref;
}

import { useState } from 'react';
import { MemberEntry } from './member-entry';
import { MemberFilter } from './member-filter';

export function MemberList(props: MemberListProps) {
	const [filter, setFilter] = useState('');
	const { members, total } = useMembers(props, filter);
	return (
		<DocSection
			id="members"
			title="Members"
			count={members.length}
			tools={total > 12 && <MemberFilter value={filter} onChange={setFilter} />}
		>
			<ul className="member-list m-0 list-none divide-y divide-border border-y border-border p-0">
				{members.map((member, index) => (
					<li className="member-item" key={member.href ?? index}>
						<MemberEntry member={member} />
					</li>
				))}
			</ul>
			{!members.length && (
				<p role="status" className="event-empty">
					No matching members.
				</p>
			)}
		</DocSection>
	);
}
