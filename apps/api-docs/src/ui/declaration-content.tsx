import type { FragmentExport } from '@graindoc/crawler';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { Declaration } from './declaration';
import { DeclarationList } from './declaration-list';
import { DocSection } from './docs/index';
import type { ReferenceProps, RouteHref } from './lib/types';
import { MemberList } from './members/member-list';
import { Reveal } from './primitives/reveal';

interface DeclarationContentProps extends ReferenceProps {
	declaration: ApiSymbol;
	members: FragmentExport[];
	href: RouteHref;
	variants: FragmentExport[];
}
export function DeclarationContent({ declaration, members, view, hrefFor, href, variants }: DeclarationContentProps) {
	const symbol = declaration;
	const compact = (
		<DocSection id="members" title="Members" count={members.length}>
			<DeclarationList entries={members} href={href} />
		</DocSection>
	);
	return (
		<>
			<Declaration {...{ symbol, view, hrefFor, variants, href }} />
			{(members.length > 0 || !!symbol.inherited_members?.length) && (
				<Reveal fallback={compact}>
					<MemberList entries={members} owner={symbol} view={view} href={href} hrefFor={hrefFor} />
				</Reveal>
			)}
		</>
	);
}
