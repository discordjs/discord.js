import { ChevronRight } from 'lucide-react';
import { useId } from 'react';
import { DocsLink } from '../docs-link';
import { KindIcon } from '../kind-icon';
import type { Member } from './member-data';
import { MemberTitle } from './member-title';
import { memberTransition } from './member-transition';

interface MemberEntryProps {
	member: Member;
}

export function MemberEntry({ member }: MemberEntryProps) {
	const descriptionId = useId();
	const { name, href, kind, origin, overload, summary } = member;
	const title = overload ? `${name} (${overload})` : name;
	const label = [title, origin?.label].filter(Boolean).join(', ');
	const content = (
		<>
			<span className="compact:hidden">
				<KindIcon kind={kind} />
			</span>
			<span className="member-body grid min-w-0 gap-0.5">
				<MemberTitle member={member} />
				{summary && (
					<span className="member-description text-[0.85rem]/[1.48] wrap-anywhere text-copy" id={descriptionId}>
						{summary}
					</span>
				)}
			</span>
			{href && <ChevronRight className="mt-1 text-muted-foreground" size={15} aria-hidden="true" />}
		</>
	);
	if (!href) return <div className="member-row member-layout">{content}</div>;
	return (
		<DocsLink
			preload="viewport"
			style={member.symbol && memberTransition(member.symbol.id)}
			href={href}
			aria-label={label}
			aria-describedby={summary ? descriptionId : undefined}
			className="member-row member-layout hover:bg-rail focus-visible:bg-rail"
		>
			{content}
		</DocsLink>
	);
}
