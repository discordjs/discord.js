import { PreviewCard } from '@base-ui/react/preview-card';
import { ArrowUpRight, Box } from 'lucide-react';
import { Fragment, createContext, useTransition, use, useContext, useState, type ContextType } from 'react';
import { DocsLink } from './docs-link';
import { KindIcon, KindTooltips } from './kind-icon';
import { docsRegistry } from './lib/address';
import { previewRequest } from './lib/declarations';
import type { PreviewData, PreviewInline, Token } from './lib/types';
import { Reveal } from './primitives/reveal';
import { CurrentRelease } from './release';
import { ScrollList } from './scroll-list';

const Preview = createContext<ReturnType<typeof PreviewCard.createHandle<string>> | null>(null);

export function TypePreviews({
	children,
	current,
}: {
	children: React.ReactNode;
	current: ContextType<typeof CurrentRelease>;
}) {
	const [handle] = useState(() => PreviewCard.createHandle<string>());
	return (
		<CurrentRelease value={current}>
			<Preview.Provider value={handle}>
				<KindTooltips>
					{children}
					<PreviewCard.Root handle={handle}>
						{({ payload }) => (
							<PreviewCard.Portal>
								<PreviewCard.Positioner
									side="top"
									align="start"
									sideOffset={9}
									collisionPadding={14}
									className="type-positioner"
								>
									<PreviewCard.Popup className="type-preview">
										{payload && <PreviewBody key={payload} href={payload} />}
									</PreviewCard.Popup>
								</PreviewCard.Positioner>
							</PreviewCard.Portal>
						)}
					</PreviewCard.Root>
				</KindTooltips>
			</Preview.Provider>
		</CurrentRelease>
	);
}

export function TypeLink({ href, children }: { href: string; children: React.ReactNode }) {
	const handle = useContext(Preview);
	if (!handle || !href.startsWith('/') || !docsRegistry(href))
		return (
			<DocsLink href={href} className="code-reference">
				{children}
			</DocsLink>
		);
	return (
		<PreviewCard.Trigger
			className="code-reference"
			render={<DocsLink href={href} />}
			handle={handle}
			payload={href}
			delay={230}
			closeDelay={200}
		>
			{children}
		</PreviewCard.Trigger>
	);
}

function PreviewSummary({ runs }: { runs: PreviewInline[] }) {
	return (
		<p className="preview-summary">
			{runs.map((run, index) => {
				let content: React.ReactNode = run.text;
				if (run.code) content = <code>{content}</code>;
				if (run.bold) content = <strong>{content}</strong>;
				if (run.italic) content = <em>{content}</em>;
				if (run.strike) content = <del>{content}</del>;
				return run.href ? (
					<DocsLink key={index} href={run.href}>
						{content}
					</DocsLink>
				) : (
					<Fragment key={index}>{content}</Fragment>
				);
			})}
		</p>
	);
}

function Tokens({ tokens }: { tokens: Token[] }) {
	return tokens.map((token, index) => (
		<span
			key={index}
			style={{
				color: token.color,
				fontStyle: token.fontStyle ? 'italic' : undefined,
			}}
		>
			{token.text}
		</span>
	));
}

async function previewPage(
	current: ContextType<typeof CurrentRelease>,
	href: string,
	offset: number,
): Promise<PreviewData | null> {
	try {
		if (href.startsWith('/npm/')) {
			const target = previewRequest(href);
			if (!target) return null;
			const { preview, openRelease } = await import('./lib/preview-browser');
			const release = await openRelease(target.id, target.selected.entryPoint, current);
			return await preview(release, target.selected, offset);
		}
		return null;
	} catch {
		return null;
	}
}

interface PreviewProps {
	href: string;
}

function PreviewBody({ href }: PreviewProps) {
	const current = use(CurrentRelease);
	const [first] = useState(() => previewPage(current, href, 0));
	return (
		<div aria-live="polite">
			<Reveal fallback={<p role="status">Loading definition…</p>}>
				<PreviewContent href={href} first={first} />
			</Reveal>
		</div>
	);
}

interface PreviewContentProps extends PreviewProps {
	first: Promise<PreviewData | null>;
}

function PreviewContent({ href, first }: PreviewContentProps) {
	const initial = use(first);
	return (
		<>
			{initial ? <PreviewDetails href={href} initial={initial} /> : <p role="status">Preview unavailable</p>}
			<div className="preview-footer">
				{initial && (
					<span>
						<Box />
						{initial.pkg}@{initial.version}
					</span>
				)}
				<DocsLink href={href}>
					View definition <ArrowUpRight />
				</DocsLink>
			</div>
		</>
	);
}

interface PreviewDetailsProps extends PreviewProps {
	initial: PreviewData;
}
function PreviewDetails({ href, initial }: PreviewDetailsProps) {
	const current = use(CurrentRelease);
	const [appending, startTransition] = useTransition();
	const [pages, setPages] = useState<Promise<PreviewData | null>[]>([]);
	const members = [...initial.members];
	let failed = false;
	for (const request of pages) {
		const page = use(request);
		if (!page?.members.length) {
			failed = true;
			break;
		}
		members.push(...page.members);
	}
	const data = { ...initial, members };
	function loadMore() {
		if (appending) return;
		const next = previewPage(current, href, members.length);
		startTransition(() => setPages([...(failed ? pages.slice(0, -1) : pages), next]));
	}
	const label =
		data.kind === 'enum'
			? data.members.some((member) => member.tokens.some((token) => token.text.trim() === '='))
				? 'Values'
				: 'Variants'
			: data.members.every((member) => ['field', 'struct-field', 'property'].includes(member.kind))
				? 'Fields'
				: 'Members';
	return (
		<>
			<div className="preview-heading">
				<KindIcon kind={data.kind} standalone />
				<strong>{data.name}</strong>
			</div>
			<pre tabIndex={0} aria-label="Type signature">
				<code>
					<Tokens tokens={data.tokens} />
				</code>
			</pre>
			{data.summary.length > 0 && <PreviewSummary runs={data.summary} />}
			{data.members.length > 0 && (
				<div
					className="preview-members"

					onScrollCapture={(event) => {
						const list = event.target as HTMLElement;
						if (
							!failed &&
							data.members.length < data.memberCount &&
							list.scrollHeight - list.scrollTop - list.clientHeight < 150
						)
							loadMore();
					}}
				>
					<div className="preview-label">
						{label} <span>{data.memberCount}</span>
					</div>
					<ScrollList items={data.members} label={label}>
						{(member) => (
							<DocsLink
								href={member.href}
								title={(member.named ? member.name : '') + member.tokens.map((token) => token.text).join('')}
							>
								{data.kind !== 'enum' && <KindIcon kind={member.kind} />}
								<code>
									{member.named && <strong>{member.name}</strong>}
									<Tokens tokens={member.tokens} />
								</code>
							</DocsLink>
						)}
					</ScrollList>
					{failed && (
						<p role="status">
							Couldn’t load more members. <button onClick={loadMore}>Retry</button>
						</p>
					)}
				</div>
			)}
		</>
	);
}
