import { Box, Braces, Globe, Hammer, Layers, Radio, Text, Wrench } from 'lucide-react';

const icons = new Map([
	['discord.js', Box],
	['discord-api-types', Braces],
	['@discordjs/builders', Hammer],
	['@discordjs/rest', Globe],
	['@discordjs/ws', Radio],
	['@discordjs/collection', Layers],
	['@discordjs/formatters', Text],
	['@discordjs/util', Wrench],
]);

interface PackageIconProps {
	name?: string;
	primary?: boolean;
}

export function PackageIcon({ name, primary = false }: PackageIconProps) {
	const Icon = icons.get(name ?? '') ?? Box;
	const colors = primary
		? 'bg-brand text-paper'
		: 'bg-canvas text-muted-foreground group-aria-[current=true]:bg-paper group-aria-[current=true]:text-brand';
	return (
		<span className={`grid size-6 flex-none place-items-center rounded-lg ${colors}`}>
			<Icon aria-hidden="true" size={16} />
		</span>
	);
}
