import { ChevronDown } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface VersionPickerProps {
	version: string;

	selectAction: (version: string) => void | Promise<void>;
}

export function VersionPicker({ version, selectAction }: VersionPickerProps) {
	const ref = useRef<HTMLDetailsElement>(null);
	useEffect(() => {
		function dismiss(e: PointerEvent | KeyboardEvent) {
			if (
				ref.current?.open &&
				(('key' in e && e.key === 'Escape') || (e.target instanceof Node && !ref.current.contains(e.target)))
			)
				ref.current.open = false;
		}
		document.addEventListener('pointerdown', dismiss);
		document.addEventListener('keydown', dismiss);
		return () => {
			document.removeEventListener('pointerdown', dismiss);
			document.removeEventListener('keydown', dismiss);
		};
	}, []);
	return (
		<details className="version-picker" ref={ref}>
			<summary title="Change package version">
				<span>v{version}</span>
				<ChevronDown />
			</summary>
			<form
				action={(data) => {
					if (ref.current) ref.current.open = false;
					return selectAction(String(data.get('version') ?? '').trim());
				}}
			>
				<label>
					Version or tag
					<input name="version" maxLength={128} placeholder="latest" spellCheck={false} autoCapitalize="none" />
				</label>
				<button type="submit" className="primary-button">
					Open release
				</button>
			</form>
		</details>
	);
}
