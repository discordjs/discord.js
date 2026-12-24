import { openDatabase } from '@graindoc/server/worker';
import { site } from './catalog';

export const db = openDatabase(site);
