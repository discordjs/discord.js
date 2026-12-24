import { useHydrated } from '@tanstack/react-router';
import { Search } from 'lucide-react';

interface MemberFilterProps {
	value: string;
	onChange: (value: string) => void;
}

export function MemberFilter({ value, onChange }: MemberFilterProps) {
	const hydrated = useHydrated();
	return (
		<label className="event-filter">
			<Search aria-hidden="true" size={15} />
			<input
				type="search"
				aria-label="Filter members"
				disabled={!hydrated}
				placeholder="Filter members…"
				value={value}
				onChange={(e) => onChange(e.target.value)}
			/>
		</label>
	);
}
