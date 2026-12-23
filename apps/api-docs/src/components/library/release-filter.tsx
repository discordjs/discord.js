import { useEffect, useRef } from 'react';

interface ReleaseFilterProps {
	value: string;
	onChange: (value: string) => void;
}

export function ReleaseFilter({ value, onChange }: ReleaseFilterProps) {
	const input = useRef<HTMLInputElement>(null);
	useEffect(() => {
		function focus(event: KeyboardEvent) {
			if (event.isComposing) return;
			if (event.key !== '/' && !((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) return;
			event.stopPropagation();
			if (event.target === input.current && event.key === '/') return;
			event.preventDefault();
			input.current?.focus();
		}
		document.addEventListener('keydown', focus, true);
		return () => document.removeEventListener('keydown', focus, true);
	}, []);
	return (
		<input
			className="my-4 w-full rounded-(--radius) border border-border px-3 py-2"
			ref={input}
			type="search"
			aria-label="Filter releases"
			placeholder="Filter releases…"
			value={value}
			onChange={(e) => onChange(e.target.value)}
		/>
	);
}
