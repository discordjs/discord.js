import { ChevronsUpDown } from 'lucide-react';
import { PackageIcon } from './package-icon';

interface PackageTriggerProps {
	name?: string;
}

function packageLabel(name?: string) {
	if (!name) return 'Packages';
	if (name === 'discord-api-types') return 'API Types';
	return name.replace(/^@discordjs\//, '');
}

export function PackageTrigger({ name }: PackageTriggerProps) {
	return (
		<button
			type="button"
			className="package-trigger"
			popoverTarget="package-menu"
			aria-label={name ? 'Switch package, current package ' + name : 'Switch package'}
			title={name ?? 'Switch package'}
		>
			<PackageIcon name={name} primary />
			<span className="truncate max-[481px]:hidden">{packageLabel(name)}</span>
			<ChevronsUpDown className="ml-auto flex-none text-muted-foreground" size={14} aria-hidden="true" />
		</button>
	);
}
