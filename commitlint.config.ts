// Match bot identities only, so humans at these companies can still be credited.
const agentEmails = [
	/^noreply@anthropic\.com$/,
	/^cursoragent@cursor\.com$/,
	/^\d+\+(?:copilot|coderabbitai\[bot\])@users\.noreply\.github\.com$/,
];

const trailerEmail = /^(?:co-authored-by|signed-off-by):.*<(?<email>[^>]+)>/gim;

function hasAgentTrailer(raw: string) {
	return [...raw.matchAll(trailerEmail)].some((match) =>
		agentEmails.some((agent) => agent.test(match.groups!.email!.toLowerCase())),
	);
}

export default {
	extends: ['@commitlint/config-angular'],
	plugins: [
		{
			rules: {
				'no-agent-trailers': ({ raw }: { raw: string }) => [
					!hasAgentTrailer(raw),
					'AI tools must not be listed as Co-authored-by or Signed-off-by. Use an Assisted-by trailer instead (see AGENTS.md).',
				],
			},
		},
	],
	rules: {
		'type-enum': [
			2,
			'always',
			['chore', 'build', 'ci', 'docs', 'feat', 'fix', 'perf', 'refactor', 'revert', 'style', 'test', 'types'],
		],
		'scope-case': [0],
		'subject-exclamation-mark': [0],
		'no-agent-trailers': [2, 'always'],
	},
};
