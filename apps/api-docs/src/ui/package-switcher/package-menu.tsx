import { ArrowUpRight, Check } from 'lucide-react';
import type { KeyboardEvent, ToggleEvent } from 'react';
import { DocsLink } from '../docs-link';
import { PackageIcon } from './package-icon';

interface PackageMenuProps {
	current?: string;
	packages: { name: string; href: string }[];
	libraryLinks: { label: string; href: string }[];
}

const menuLink = [
	'group flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-ink',
	'hover:bg-canvas hover:text-brand focus-visible:bg-canvas focus-visible:text-brand',
	'aria-[current=true]:bg-tint aria-[current=true]:text-brand',
].join(' ');

export function PackageMenu({ current, packages, libraryLinks }: PackageMenuProps) {
	return (
		<div
			id="package-menu"
			popover="auto"
			role="navigation"
			aria-label="Switch package"
			className="package-panel"
			onToggle={focusCurrent}
			onKeyDown={moveFocus}
			onClick={(event) => {
				if ((event.target as Element).closest('a')) event.currentTarget.hidePopover();
			}}
		>
			<div>
				{packages.map(({ name, href }) => (
					<DocsLink
						preload="intent"
						className={menuLink}
						key={name}
						href={href}
						aria-current={current === name ? 'true' : undefined}
					>
						<PackageIcon name={name} />
						<span>{name}</span>
						{current === name && <Check aria-hidden="true" size={15} />}
					</DocsLink>
				))}
			</div>
			<div className="hidden justify-between border-t border-border pt-1 narrow:flex">
				{libraryLinks.map(({ href, label }) => (
					<DocsLink key={href} className={menuLink} href={href}>
						{label}
					</DocsLink>
				))}
			</div>
			<div className="flex border-t border-border pt-1">
				<a className={menuLink} href="https://github.com/discordjs/discord.js">
					GitHub <ArrowUpRight size={14} />
				</a>
			</div>
		</div>
	);
}

// Native popovers handle dismissal and restore focus to the trigger.
function focusCurrent(event: ToggleEvent<HTMLDivElement>) {
	if (event.newState !== 'open') return;
	const menu = event.currentTarget;
	const current = menu.querySelector<HTMLAnchorElement>('a[aria-current]');
	(current ?? menu.querySelector('a'))?.focus({ preventScroll: true });
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
	if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
	const links = Array.from(event.currentTarget.querySelectorAll('a')).filter((link) => link.getClientRects().length);
	const index = links.indexOf(event.target as HTMLAnchorElement);
	if (index < 0) return;
	event.preventDefault();
	const next = index + (event.key === 'ArrowDown' ? 1 : -1);
	links[(next + links.length) % links.length].focus();
}
