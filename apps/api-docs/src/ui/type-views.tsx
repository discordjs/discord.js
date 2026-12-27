import type { Symbol as ApiSymbol } from '@graindoc/model';
import { use, useState, Suspense, type ReactNode } from 'react';
import { DocSection, CopyCode } from './docs/index';
import { CurrentRelease } from './release';
import { TypeControls } from './type-controls';

type Display = { text: string; code: ReactNode; canExpand: boolean };

type ViewState = {
	level: number;
	cache: Record<number, Display>;
	ceiling: number;
	simplified: boolean;
	outcome: { status: 'ready' } | { status: 'limited' | 'failed'; message: string };
};

const original: ViewState = { level: 0, cache: {}, ceiling: 6, simplified: false, outcome: { status: 'ready' } };

interface TypeViewsProps {
	enabled: boolean;
	symbol: ApiSymbol;
	children: ReactNode;
	tools: ReactNode;
	source?: ReactNode;
}

export function TypeViews(props: TypeViewsProps) {
	return (
		<Suspense fallback={props.children}>
			<SignatureView {...props} />
		</Suspense>
	);
}

function SignatureView({ enabled, symbol, children, tools, source }: TypeViewsProps) {
	const current = use(CurrentRelease);
	const { text } = symbol.signature;
	const [request, setRequest] = useState<{ status: 'original' } | { status: 'requested'; result: Promise<ViewState> }>({
		status: 'original',
	});
	const state = request.status === 'requested' ? use(request.result) : original;
	const { level, ceiling, simplified, outcome } = state;
	const notice = outcome.status === 'ready' ? '' : outcome.message;
	const active = state.cache[level];

	async function expandedView(previous: ViewState, next: number): Promise<ViewState> {
		const { level, cache } = previous;
		if (!next || cache[next]) return { ...previous, level: next, outcome: { status: 'ready' } };
		try {
			const { loadSignature } = await import('./load-signature');
			const view = current && (await loadSignature(current.release, symbol, current.entryPoint, next));
			if (!view) throw new Error('Type view unavailable');
			if (view.limited || view.text === (cache[level]?.text ?? text)) {
				return {
					...previous,
					...(next < 0 ? { simplified: true } : { ceiling: level }),
					outcome: {
						status: 'limited',
						message: view.limited ? 'Expansion limit reached' : next < 0 ? 'Already simplified' : 'Fully expanded',
					},
				};
			}
			return {
				...previous,
				cache: { ...cache, [next]: view },
				ceiling: next > 0 && !view.canExpand ? next : previous.ceiling,
				level: next,
				outcome: { status: 'ready' },
			};
		} catch {
			return { ...previous, outcome: { status: 'failed', message: 'Couldn’t resolve types. Try again.' } };
		}
	}
	return (
		<DocSection
			className="signature"
			id="signature"
			title="Signature"
			tools={
				<>
					{enabled && current && (
						<TypeControls
							level={level}
							ceiling={ceiling}
							simplified={simplified}
							selectAction={(next) => setRequest({ status: 'requested', result: expandedView(state, next) })}
						/>
					)}
					{tools}
					<div className="signature-tools">
						{source}
						<CopyCode key={active?.text ?? text} text={active?.text ?? text} />
					</div>
				</>
			}
		>
			{enabled && current && (
				<span className={notice ? 'type-notice' : 'visually-hidden'} role="status">
					{notice ||
						(level === 0 ? 'Original signature' : level < 0 ? 'Simplified signature' : 'Expanded to level ' + level)}
				</span>
			)}
			{active?.code ?? children}
		</DocSection>
	);
}
