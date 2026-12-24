import type * as Grain from '@graindoc/model';
import { Suspense } from 'react';
import { Documentation as Body } from './documentation';
import { publicDocs } from './lib/documentation';
import { useDocs } from './provider';

export function Documentation({ value }: { value: Grain.Documentation }) {
	const { hrefFor } = useDocs();
	return (
		<Suspense fallback={<p>{value.summary}</p>}>
			<Body documentation={publicDocs(value)} hrefFor={hrefFor} />
		</Suspense>
	);
}
