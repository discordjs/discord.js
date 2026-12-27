import { Bookmark } from 'lucide-react';
import { createContext, useContext, useEffect, useState } from 'react';
import { address, packageHref } from './lib/address';
import type { LibrarySection, PackageItem, PackageKey } from './lib/types';

const empty: Record<LibrarySection, PackageItem[]> = { saved: [], recent: [] };
const Library = createContext(empty);
export const useLibrary = () => useContext(Library);
const keyFor = (item: PackageKey) => packageHref(item);
const storageKey = 'grain.library.v1';

function readLibrary() {
	try {
		const data = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
		const valid = (list: PackageItem[]) =>
			list.filter(
				(item) => item && address(item.name, item.version, item.ecosystem) && typeof item.description === 'string',
			);
		return { saved: valid(data.saved), recent: valid(data.recent) };
	} catch {
		return empty;
	}
}
function save(item: PackageItem, section: LibrarySection, toggle = false) {
	const data = readLibrary();
	const other = data[section].filter((row) => keyFor(row) !== keyFor(item));
	const next = toggle && other.length < data[section].length ? other : [item, ...other];
	try {
		localStorage.setItem(
			storageKey,
			JSON.stringify({ ...data, [section]: section === 'recent' ? next.slice(0, 60) : next }),
		);
		window.dispatchEvent(new Event('grain-library'));
	} catch {
		window.dispatchEvent(new Event('grain-storage-error'));
	}
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
	const [state, setState] = useState<{ status: 'initial' | 'ready' | 'write-failed'; library: typeof empty }>({
		status: 'initial',
		library: empty,
	});
	useEffect(() => {
		const refresh = () => {
			setState({ status: 'ready', library: readLibrary() });
		};
		const failed = () => setState((current) => ({ ...current, status: 'write-failed' }));
		refresh();
		window.addEventListener('storage', refresh);
		window.addEventListener('grain-library', refresh);
		window.addEventListener('grain-storage-error', failed);
		return () => {
			window.removeEventListener('storage', refresh);
			window.removeEventListener('grain-library', refresh);
			window.removeEventListener('grain-storage-error', failed);
		};
	}, []);
	return (
		<Library.Provider value={state.library}>
			{children}
			{state.status === 'write-failed' && (
				<div role="alert" className="storage-error">
					Enable browser storage to save packages.
					<button onClick={() => setState({ ...state, status: 'ready' })}>Dismiss</button>
				</div>
			)}
		</Library.Provider>
	);
}

export function SavePackage({ item }: { item: PackageItem }) {
	const saved = useLibrary().saved.some((p) => keyFor(p) === keyFor(item));
	const label = (saved ? 'Remove bookmark for ' : 'Bookmark ') + item.name + '@' + item.version;
	return (
		<button
			type="button"
			className="save-package"
			title={label}
			aria-label={label}
			aria-pressed={saved}
			onClick={() => save(item, 'saved', true)}
		>
			<Bookmark aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
		</button>
	);
}

export function Remember({ item }: { item: PackageItem }) {
	const { ecosystem, name, version, description } = item;
	useEffect(() => {
		save({ ecosystem, name, version, description }, 'recent');
	}, [ecosystem, name, version, description]);
	return null;
}
