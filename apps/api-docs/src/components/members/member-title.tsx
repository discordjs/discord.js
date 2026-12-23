import {
	MemberHeading,
	MemberSignature as SignatureSlot,
	MemberName,
	MemberOrigin,
	type Member,
} from '@graindoc/reference/members';
import { MemberSignature } from './member-signature';

interface MemberTitleProps {
	member: Pick<Member, 'name' | 'signature' | 'kind' | 'origin' | 'overload'>;
}

export function MemberTitle({ member }: MemberTitleProps) {
	const { name, kind, overload, origin } = member;
	const callable = kind === 'method' || kind === 'function' || kind === 'constructor';
	return (
		<MemberHeading className="flex min-w-0 items-baseline gap-2">
			<SignatureSlot className="min-w-0 whitespace-pre-wrap wrap-anywhere font-mono text-[0.82rem]/[1.55] text-muted-foreground [text-indent:2ch_hanging_each-line] compact:hidden">
				<MemberSignature name={name} signature={member.signature} />
			</SignatureSlot>
			<MemberName className="hidden min-w-0 font-mono text-sm wrap-anywhere compact:block">
				<strong>{name}</strong>
				{callable && '()'}
				{overload && <small className="ml-2.5 font-sans text-xs">Overload {overload}</small>}
			</MemberName>
			{origin && (
				<MemberOrigin title={origin.label} data-inherited={origin.badge === 'Inherited'} className="origin-badge">
					{origin.badge}
				</MemberOrigin>
			)}
		</MemberHeading>
	);
}
