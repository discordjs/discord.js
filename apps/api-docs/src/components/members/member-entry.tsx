import { DocsLink } from '@graindoc/reference';
import { KindIcon } from '@graindoc/reference/components/docs-controls';
import { MemberRow, MemberBody, MemberDescription, type Member } from '@graindoc/reference/members';
import { ChevronRight } from 'lucide-react';
import { useId } from 'react';
import { MemberTitle } from './member-title';

interface MemberEntryProps {
	member: Member;
}

export function MemberEntry({ member }: MemberEntryProps) {
	const descriptionId = useId();
	const { name, href, kind, origin, overload, summary } = member;
	const title = overload ? `${name} (${overload})` : name;
	const label = origin ? `${title}, ${origin.label}` : title;
	return (
		<MemberRow
			render={href ? <DocsLink href={href} /> : undefined}
			className="member-layout [&[href]]:hover:bg-rail [&[href]]:focus-visible:bg-rail"
			aria-describedby={summary ? descriptionId : undefined}
			aria-label={href ? label : undefined}
		>
			<span className="compact:hidden">
				<KindIcon kind={kind} />
			</span>
			<MemberBody className="grid min-w-0 gap-0.5">
				<MemberTitle member={member} />
				{summary && (
					<MemberDescription className="text-[0.85rem]/[1.48] wrap-anywhere text-copy" id={descriptionId}>
						{summary}
					</MemberDescription>
				)}
			</MemberBody>
			{href && <ChevronRight className="mt-1 text-muted-foreground" size={15} aria-hidden="true" />}
		</MemberRow>
	);
}
