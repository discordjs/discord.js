import { Tooltip } from '@base-ui/react/tooltip';
import { createContext, useContext, useId, useState } from 'react';
import { DocsLink } from './docs-link';
import { kindInfo } from './lib/exports';

const KindTips = createContext<ReturnType<typeof Tooltip.createHandle<string>> | null>(null);

export function KindTooltips({ children }: { children: React.ReactNode }) {
	const [handle] = useState(() => Tooltip.createHandle<string>());
	return (
		<KindTips.Provider value={handle}>
			{children}
			<Tooltip.Root handle={handle}>
				{({ payload }) => (
					<Tooltip.Portal>
						<Tooltip.Positioner sideOffset={6} collisionPadding={8} className="kind-positioner">
							<Tooltip.Popup className="kind-tip">{payload}</Tooltip.Popup>
						</Tooltip.Positioner>
					</Tooltip.Portal>
				)}
			</Tooltip.Root>
		</KindTips.Provider>
	);
}

export function KindIcon({
	kind,
	standalone = false,
	triggerId,
}: {
	kind?: string;
	standalone?: boolean;
	triggerId?: string;
}) {
	const handle = useContext(KindTips);
	const info = kindInfo(kind);
	const icon = (
		<span
			className={`kind-icon codicon codicon-${info.icon} ${info.tone}`}
			role={standalone ? 'img' : undefined}
			aria-hidden={standalone ? undefined : true}
			aria-label={standalone ? info.label : undefined}
		/>
	);
	if (!handle || !standalone) return icon;
	return (
		<Tooltip.Trigger
			id={triggerId}
			handle={handle}
			payload={info.label}
			delay={180}
			render={icon}
			tabIndex={triggerId ? undefined : 0}
		/>
	);
}

export function DeclarationLink({ kind, href, children }: { kind?: string; href?: string; children: React.ReactNode }) {
	const handle = useContext(KindTips);
	const id = useId();
	const content = (
		<>
			<KindIcon kind={kind} standalone triggerId={href ? id : undefined} />
			<span>{children}</span>
		</>
	);
	if (!href) return <span className="declaration-link">{content}</span>;
	// Let the link stay the only tab stop in a row.
	return (
		<DocsLink
			href={href}
			className="declaration-link"
			preload="viewport"
			onFocus={(event) => {
				if (event.currentTarget.matches(':focus-visible')) handle?.open(id);
			}}
			onBlur={() => handle?.close()}
		>
			{content}
		</DocsLink>
	);
}
