import type { CSSProperties } from 'react';

// Grain IDs distinguish inherited members, overloads and package versions.
export function memberTransition(id: string): CSSProperties {
	const key = id.replace(/[^a-zA-Z0-9-]/gu, (char) => '_' + char.codePointAt(0) + '_');
	return { '--member-name': 'name-' + key, '--member-description': 'description-' + key } as CSSProperties;
}
