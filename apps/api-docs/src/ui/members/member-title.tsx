import type { Member } from './member-data';
import { MemberSignature } from './member-signature';

interface MemberTitleProps {
	member: Member;
}

export function MemberTitle({ member }: MemberTitleProps) {
	const { name, kind, overload, origin } = member;

	const callable = kind === 'method' || kind === 'function' || kind === 'constructor';
	return (
		<span className="member-heading flex min-w-0 items-baseline gap-2">
			<code className="member-signature min-w-0 whitespace-pre-wrap wrap-anywhere font-mono text-[0.82rem]/[1.55] text-muted-foreground [text-indent:2ch_hanging_each-line] compact:text-sm">
				<MemberSignature name={name} signature={member.signature} />
				<span className="hidden compact:inline">
					{callable && '()'}
					{overload && <small className="ml-2.5 font-sans text-xs">Overload {overload}</small>}
				</span>
			</code>
			{origin && (
				<span title={origin.label} data-inherited={origin.badge === 'Inherited'} className="member-origin origin-badge">
					{origin.badge}
				</span>
			)}
		</span>
	);
}
