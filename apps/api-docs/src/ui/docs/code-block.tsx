import type { FragmentTypeView } from '@graindoc/crawler';
import { CodeXml } from 'lucide-react';
import { Fragment, use } from 'react';
import type { HrefFor } from '../lib/types';
import { layoutSignature } from '../signature-layout';
import { TypeLink } from '../type-link';
import { CopyCode } from './copy-code';
import { tokenize, highlightResource, languageLabel } from './lib/highlighting';

export function CodeBlock({
	text,
	expression,
	hrefFor,
	language,
	signature = false,
	highlight = true,
}: {
	text: string;
	expression?: FragmentTypeView;
	hrefFor?: HrefFor;
	language?: string;
	signature?: boolean;
	highlight?: boolean;
}) {
	if (signature && expression) {
		expression = layoutSignature(text, expression);
		text = expression.parts.map((part) => part.text).join('');
	}
	const resource = highlight && highlightResource(text, language);
	const parts = tokenize(resource ? use(resource) : undefined, text, language, expression?.parts);
	const numbered = signature && text.includes('\n');
	const marker = numbered && <span className="line-start" aria-hidden="true" />;
	return (
		<div className="code-block">
			{!signature && (
				<div className="code-toolbar">
					<span>
						{language === 'ts' ? <b className="ts-mark">TS</b> : <CodeXml aria-hidden="true" />}
						{languageLabel(language)}
					</span>
					<CopyCode text={text} />
				</div>
			)}
			<div
				className="code-scroll"
				role="region"
				aria-label={signature ? 'Declaration source' : `${languageLabel(language)} example`}
				tabIndex={0}
			>
				<pre>
					<code className={numbered ? 'numbered' : undefined}>
						{marker}
						{parts.map((part, index) => {
							const hrefs = hrefFor
								? [
										...new Set(
											part.targets
												.map((target) => hrefFor(target.reference, target.symbol))
												.filter((href) => href !== undefined),
										),
									]
								: [];
							const content = part.tokens.map((token, index) => {
								const value =
									numbered && token.text.includes('\n')
										? token.text.split('\n').map((line, i) => (
												<Fragment key={i}>
													{i > 0 && (
														<>
															{'\n'}
															{marker}
														</>
													)}
													{line}
												</Fragment>
											))
										: token.text;
								return token.color ? (
									<span
										key={index}
										style={{
											color: token.color,
											fontStyle: (token.fontStyle ?? 0) & 1 ? 'italic' : undefined,
										}}
									>
										{value}
									</span>
								) : (
									<Fragment key={index}>{value}</Fragment>
								);
							});
							return hrefs.length === 1 ? (
								<TypeLink key={index} href={hrefs[0]}>
									{content}
								</TypeLink>
							) : (
								<Fragment key={index}>{content}</Fragment>
							);
						})}
					</code>
				</pre>
			</div>
		</div>
	);
}
