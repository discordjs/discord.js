import { useState } from 'react';
import { CopyAction } from './copy-action';
import type { PackageKey } from './lib/types';
import { ToggleGroup, ToggleGroupItem } from './primitives/toggle-group';

export function Install({ id }: { id: PackageKey }) {
	const [manager, setManager] = useState('npm');
	const command = manager + (manager === 'npm' ? ' install ' : ' add ') + id.name + '@' + id.version;
	return (
		<div className="install-panel">
			{
				<ToggleGroup
					className="install-tabs"
					aria-label="Package manager"
					variant="joined"
					size="sm"
					value={[manager]}
					onValueChange={([name]) => {
						if (name) setManager(name);
					}}
				>
					{['npm', 'pnpm', 'yarn', 'bun'].map((name) => (
						<ToggleGroupItem key={name} value={name}>
							{name}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			}
			<div className="install-command">
				<code>
					<span aria-hidden="true">$ </span>
					{command}
				</code>
				<CopyAction key={command} text={command} label="Copy" />
			</div>
		</div>
	);
}
