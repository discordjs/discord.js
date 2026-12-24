import { createContext, useContext, type ReactNode } from 'react';
import type { ReferenceProps } from '../lib/types';

interface DocsContext extends ReferenceProps {
	language: string;
}

const Docs = createContext<DocsContext | null>(null);

interface DocsProviderProps extends DocsContext {
	children: ReactNode;
}

export function DocsProvider({ children, ...docs }: DocsProviderProps) {
	return <Docs.Provider value={docs}>{children}</Docs.Provider>;
}

export function useDocs() {
	const docs = useContext(Docs);
	if (!docs) throw new Error('Render documentation inside DocsProvider');
	return docs;
}
