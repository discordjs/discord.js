// Preview only the first paragraph. Keep prose as text, including inline code labels.
export function memberSummary(text: string) {
	const paragraph = text.trim().split(/\n\s*\n|(?:^|\n)\s*@\w/, 1)[0];
	const plain = paragraph
		.replace(/\{@link(?:code|plain)?\s+([^}]+)\}/g, (_, link: string) => link.split('|').at(-1)!.trim())
		.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
		.replace(/[`*]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	const first = plain.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? plain;
	if (first.length <= 155) return first;
	return (
		first
			.slice(0, 152)
			.replace(/\s+\S*$/, '')
			.trimEnd() + '…'
	);
}
