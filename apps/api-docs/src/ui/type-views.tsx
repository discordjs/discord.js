import { use, useState, Suspense, type ReactNode } from 'react';
import { DocSection } from './docs/index';
import { CopyCode } from './docs/index';
import { TypeControls } from './type-controls';

type Display = { text: string; code: ReactNode; canExpand: boolean };

type ViewState = {
	level: number;
	cache: Record<number, Display>;
	ceiling: number;
	simplified: boolean;
	notice: string;
};

const original: ViewState = { level: 0, cache: {}, ceiling: 6, simplified: false, notice: '' };

interface TypeViewsProps {
	href: string;
	text: string;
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

function SignatureView({ href, text, children, tools, source }: TypeViewsProps) {
	const [request, setRequest] = useState<Promise<ViewState>>();
	const state = request ? use(request) : original;
	const { level, ceiling, simplified, notice } = state;
	const active = state.cache[level];

	async function expandedView(previous: ViewState, next: number): Promise<ViewState> {
		const { level, cache } = previous;
		if (!next || cache[next]) return { ...previous, level: next, notice: '' };
		try {
			const { loadSignature } = await import('./load-signature');
			const view = await loadSignature(href, next);
			if (!view) throw new Error();
			if (view.limited || view.text === (cache[level]?.text ?? text)) {
				return {
					...previous,
					...(next < 0 ? { simplified: true } : { ceiling: level }),
					notice: view.limited ? 'Expansion limit reached' : next < 0 ? 'Already simplified' : 'Fully expanded',
				};
			}
			return {
				...previous,
				cache: { ...cache, [next]: view },
				ceiling: next > 0 && !view.canExpand ? next : previous.ceiling,
				level: next,
				notice: '',
			};
		} catch {
			return { ...previous, notice: 'Couldn’t resolve types. Try again.' };
		}
	}
	return (
		<DocSection
			className="signature"
			id="signature"
			title="Signature"
			tools={
				<>
					{href && (
						<TypeControls
							level={level}
							ceiling={ceiling}
							simplified={simplified}
							selectAction={(next) => setRequest(expandedView(state, next))}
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
			{href && (
				<span className={notice ? 'type-notice' : 'visually-hidden'} role="status">
					{notice ||
						(level === 0 ? 'Original signature' : level < 0 ? 'Simplified signature' : 'Expanded to level ' + level)}
				</span>
			)}
			{active?.code ?? children}
		</DocSection>
	);
}
