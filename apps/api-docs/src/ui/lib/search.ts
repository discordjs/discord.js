import { address, type Registry } from './address';

export function specifier(text: string, registry: Registry = 'npm') {
	const input = text.trim();
	const at = input.lastIndexOf('@');
	return at > 0 ? address(input.slice(0, at), input.slice(at + 1), registry) : address(input, 'latest', registry);
}
