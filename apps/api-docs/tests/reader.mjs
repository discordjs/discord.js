import { packageReader } from '@graindoc/client/helpers';
import { minimumRelease } from '../src/queries.ts';

export function releaseQuery(db, id, entryPoint) {
	return packageReader(db, id, { entryPoint, minimumRelease });
}
