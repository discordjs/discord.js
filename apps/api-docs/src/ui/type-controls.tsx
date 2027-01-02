import { Minus, Plus } from 'lucide-react';
import { startTransition } from 'react';

interface TypeControlsProps {
	level: number;
	ceiling: number;
	simplified: boolean;
	selectAction: (level: number) => void | Promise<void>;
}

export function TypeControls({ level, ceiling, simplified, selectAction }: TypeControlsProps) {
	function select(next: number) {
		startTransition(() => selectAction(next));
	}
	const down = level > 0 ? 'Collapse one type level' : 'Simplify types';
	const up = level < 0 ? 'Restore original signature' : 'Expand one type level';
	return (
		<div className="type-views" role="group" aria-label="Type expansion">
			<button
				type="button"
				title={down}
				aria-label={down}
				disabled={level <= (simplified ? 0 : -1)}
				onClick={() => select(level - 1)}
			>
				<Minus size={14} />
			</button>
			<button
				type="button"
				className="type-level"
				aria-label={`Type level ${level}. Reset to source`}
				title="Reset to source"
				disabled={!level}
				onClick={() => select(0)}
			>
				{level < 0 ? '−1' : level}
			</button>
			<button type="button" title={up} aria-label={up} disabled={level >= ceiling} onClick={() => select(level + 1)}>
				<Plus size={14} />
			</button>
		</div>
	);
}
