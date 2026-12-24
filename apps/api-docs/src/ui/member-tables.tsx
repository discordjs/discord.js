import type { Event } from '@graindoc/model';
import { Search } from 'lucide-react';
import { lazy, memo, useState } from 'react';
import { DocSection } from './docs/index';
import type { ReferenceProps } from './lib/types';
import { Reveal } from './primitives/reveal';

// The symbol already has the event data. Split the table renderer so the
// declaration, section anchor and filter can hydrate independently of the rows.
const EventRows = lazy(() => import('./event-rows'));

export const EventsTable = memo(function EventsTable({ events, view, hrefFor }: ReferenceProps & { events?: Event[] }) {
	const [filter, setFilter] = useState('');
	if (!events?.length) return null;
	const searchable = events.length > 12;
	const query = filter.trim().toLowerCase();
	const visible = searchable && query ? events.filter((event) => event.name.toLowerCase().includes(query)) : events;
	const tools = searchable ? (
		<label className="event-filter">
			<Search aria-hidden="true" size={15} />
			<input
				type="search"
				aria-label="Filter events"
				placeholder="Filter events…"
				value={filter}
				onChange={(e) => setFilter(e.target.value)}
			/>
		</label>
	) : undefined;
	return (
		<DocSection id="events" title="Events" tools={tools} count={visible.length}>
			<Reveal
				fallback={
					<div role="status" aria-busy="true" className="events-pending">
						Loading events…
					</div>
				}
			>
				<EventRows events={visible} view={view} hrefFor={hrefFor} />
			</Reveal>
			{!visible.length && (
				<p role="status" className="event-empty">
					No matching events.
				</p>
			)}
		</DocSection>
	);
});
