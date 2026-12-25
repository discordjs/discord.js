import type { FragmentTypeView } from '@graindoc/crawler';
import type { DocNode } from '@graindoc/model';

export type Token = { text: string; color?: string; fontStyle?: number };

const languages = new Map([
	['ts', ['typescript', 'TypeScript']],
	['typescript', ['typescript', 'TypeScript']],
	['tsx', ['tsx', 'TSX']],
	['js', ['javascript', 'JavaScript']],
	['javascript', ['javascript', 'JavaScript']],
	['jsx', ['jsx', 'JSX']],
	['json', ['json', 'JSON']],
	['sh', ['shellscript', 'Shell']],
	['bash', ['shellscript', 'Shell']],
	['shell', ['shellscript', 'Shell']],
	['shellscript', ['shellscript', 'Shell']],
]);

const themes = { light: 'github-light-default', dark: 'github-dark-default' };
const grammars = {
	typescript: () => import('@shikijs/langs/typescript'),
	javascript: () => import('@shikijs/langs/javascript'),
	tsx: () => import('@shikijs/langs/tsx'),
	jsx: () => import('@shikijs/langs/jsx'),
	json: () => import('@shikijs/langs/json'),
	shellscript: () => import('@shikijs/langs/shellscript'),
};
async function createHighlighter() {
	const [{ createHighlighterCore }, { createJavaScriptRegexEngine }, light, dark] = await Promise.all([
		import('shiki/core'),
		import('shiki/engine/javascript'),
		import('@shikijs/themes/github-light-default'),
		import('@shikijs/themes/github-dark-default'),
	]);
	return createHighlighterCore({
		engine: createJavaScriptRegexEngine(),
		themes: [light.default, dark.default],
		langs: [],
	});
}

type Highlighter = Awaited<ReturnType<typeof createHighlighter>>;
let core: Promise<Highlighter> | undefined;
const grammarsByName = new Map(Object.entries(grammars));
const highlighters = new Map<string, Promise<Highlighter>>();

export function highlightResource(text: string, language?: string) {
	const name = languages.get(language?.toLowerCase() ?? '')?.[0];
	if (!name || !text || text.length > 120_000) return;
	const load = grammarsByName.get(name);
	if (!load) return;
	const existing = highlighters.get(name);
	if (existing) return existing;
	core ??= createHighlighter();
	const pending = Promise.all([core, load()]).then(async ([instance, grammar]) => {
		await instance.loadLanguage(grammar.default);
		return instance;
	});
	highlighters.set(name, pending);
	pending.catch(() => highlighters.delete(name));
	return pending;
}

export function languageLabel(language?: string) {
	return languages.get(language?.toLowerCase() ?? '')?.[1] ?? 'Code';
}

export function codeText(node: DocNode): string {
	const text = node.text ?? (node.kind === 'soft-break' || node.kind === 'hard-break' ? '\n' : '');
	return text + (node.children ?? []).map(codeText).join('');
}

export async function highlightedParts(
	text: string,
	language?: string,
	parts?: FragmentTypeView['parts'],
): Promise<Array<FragmentTypeView['parts'][number] & { tokens: Token[] }>> {
	return tokenize(await highlightResource(text, language), text, language, parts);
}

export function tokenize(
	instance: Highlighter | undefined,
	text: string,
	language?: string,
	parts?: FragmentTypeView['parts'],
): Array<FragmentTypeView['parts'][number] & { tokens: Token[] }> {
	const regions = parts ?? [{ text, targets: [] }];
	const grammar = languages.get(language?.toLowerCase() ?? '')?.[0];
	const plain = () => regions.map((region) => ({ ...region, tokens: [{ text: region.text }] }));
	if (!instance || !grammar || text.length > 120_000) return plain();
	const { tokens } = instance.codeToTokens(text, {
		lang: grammar,
		themes,
		defaultColor: 'light-dark()',
	});
	let offset = 0;
	let next = 0;
	const flat = tokens.flat();
	return regions.map((region) => {
		const end = offset + region.text.length;
		const runs = [];
		while (offset < end) {
			const token = flat[next];
			const tokenEnd = token ? token.offset + token.content.length : Infinity;
			if (token && tokenEnd <= offset) {
				next++;
				continue;
			}
			if (!token || offset < token.offset) {
				const right = Math.min(end, token?.offset ?? end);
				runs.push({ text: text.slice(offset, right) });
				offset = right;
				continue;
			}
			const right = Math.min(end, tokenEnd);
			const color = token.htmlStyle?.color;
			const fontStyle = token.htmlStyle?.['font-style'] === 'italic' ? 1 : undefined;
			runs.push({ text: text.slice(offset, right), color, fontStyle });
			offset = right;
		}
		return { ...region, tokens: runs };
	});
}
