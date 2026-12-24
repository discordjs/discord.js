import { ListTree } from 'lucide-react';
import { useState, useEffect } from 'react';
import { DocsLink } from './docs-link';

export function OnThisPage() {
	const [sections, setSections] = useState<{ label: string; id: string }[]>([]);
	const [active, setActive] = useState('');
	useEffect(() => {
		const article = document.querySelector('.reference-content');
		if (!article) return;
		const collect = () => {
			const headings = [...article.querySelectorAll<HTMLElement>('h3[id]')].map((node) => {
				const label = node.dataset.anchor || node.textContent || '';

				return { label, id: node.id };
			});
			setSections(headings);
		};
		collect();
		const observer = new MutationObserver(collect);
		observer.observe(article, { childList: true, subtree: true });
		return () => observer.disconnect();
	}, []);
	useEffect(() => {
		function update() {
			const last =
				window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1 && window.scrollY > 0;
			// Several anchors can share a scroll position on a short reference page.
			const target = sections.find((item) => '#' + item.id === location.hash);
			const rect = target && document.getElementById(target.id)?.getBoundingClientRect();
			const targetInView = rect && rect.top >= 60 && rect.top < window.innerHeight;
			const current =
				targetInView && (last || window.scrollY === 0)
					? target
					: last
						? sections.at(-1)
						: (sections.findLast(
								(item) => (document.getElementById(item.id)?.getBoundingClientRect().top ?? Infinity) < 140,
							) ?? sections[0]);
			setActive(current?.id ?? '');
		}
		update();
		window.addEventListener('scroll', update, { passive: true });
		window.addEventListener('hashchange', update);
		window.addEventListener('resize', update);
		return () => {
			window.removeEventListener('scroll', update);
			window.removeEventListener('hashchange', update);
			window.removeEventListener('resize', update);
		};
	}, [sections]);
	return sections.length > 1 ? (
		<nav className="page-outline" aria-label="On this page">
			<h2>
				<ListTree aria-hidden="true" />
				On this page
			</h2>
			{sections.map(({ label, id }) => (
				<DocsLink
					onClick={() => {
						document.getElementById(id)?.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')?.click();
					}}
					href={'#' + id}
					key={id}
					aria-current={active === id ? 'location' : undefined}
				>
					{label}
				</DocsLink>
			))}
		</nav>
	) : null;
}
