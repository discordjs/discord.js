import type { FragmentExport } from '@graindoc/crawler';
import type { Symbol } from '@graindoc/model';
import { Tag } from 'lucide-react';
import { Suspense, ViewTransition } from 'react';
import { DocsLink } from './docs-link';
import { SymbolName, Source, Signature, Documentation, DocumentContent } from './docs/index';
import { signatureDocs } from './docs/lib/signature-docs';
import { kindInfo } from './lib/exports';
import type { ReferenceProps, RouteHref } from './lib/types';
import { EventsTable } from './member-tables';
import { SignatureTables } from './signature-tables';
import { TypeAncestry } from './type-ancestry';
import { TypeViews } from './type-views';

export function Declaration({
	symbol,
	view,
	hrefFor,
	variants,
	href,
}: ReferenceProps & { symbol: Symbol; variants: FragmentExport[]; href: RouteHref }) {
	const { signature } = symbol;

	const docs = signatureDocs(symbol.documentation, signature);

	const content = docs.documentation.content ?? [];
	const meta = content.filter(
		(node) => node.kind === 'section' && ['version', 'since'].includes(String(node.attributes?.role)),
	);
	const main = meta.length
		? { ...docs.documentation, content: content.filter((node) => !meta.includes(node)), markdown: '' }
		: docs.documentation;
	return (
		<article>
			<div className="declaration-heading">
				<ViewTransition name="grain-title" default="none" share="grain-shared">
					<h2>
						<SymbolName value={symbol} callable />
					</h2>
				</ViewTransition>
				<span className="declaration-kind">{kindInfo(symbol.kind).label}</span>

				{meta.length > 0 && (
					<div className="source-meta">
						{meta.map((node, i) => (
							<div key={i}>
								<Tag aria-hidden="true" />
								{node.attributes?.role === 'version' ? 'Version' : 'Since'}{' '}
								<DocumentContent content={node.children} hrefFor={hrefFor} className="source-note" />
							</div>
						))}
					</div>
				)}
			</div>
			<Documentation value={main} />
			<TypeViews
				key={symbol.id}
				href={
					view.meta.language === 'typescript' &&
					[
						'type-alias',
						'interface',
						'function',
						'method',
						'property',
						'variable',
						'index-signature',
						'call-signature',
					].includes(symbol.kind)
						? (hrefFor({ target: symbol.id }) ?? '')
						: ''
				}
				text={signature.text}
				source={symbol.source && <Source value={symbol.source} />}
				tools={
					<>
						{variants.length > 1 && (
							<nav aria-label="Overloads" className="variants">
								<span>Overload</span>
								<div>
									{variants.map((item) => (
										<DocsLink
											key={item.symbol?.id}
											aria-current={item.symbol?.id === symbol.id ? 'page' : undefined}
											href={href(item)}
										>
											{item.symbol?.overload}
										</DocsLink>
									))}
								</div>
							</nav>
						)}
					</>
				}
			>
				<Signature value={signature} />
			</TypeViews>
			<SignatureTables signature={signature} docs={docs} view={view} hrefFor={hrefFor} />
			<Suspense
				fallback={
					<p role="status" className="summary">
						Loading type ancestry…
					</p>
				}
			>
				<TypeAncestry symbol={symbol} view={view} hrefFor={hrefFor} />
			</Suspense>
			<EventsTable events={symbol.events} view={view} hrefFor={hrefFor} />
			<DocumentContent content={docs.details} hrefFor={hrefFor} className="prose doc-details" />
		</article>
	);
}
