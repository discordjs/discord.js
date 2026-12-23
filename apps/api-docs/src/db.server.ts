import { connectDatabase } from '@graindoc/reference/sqlite';
import { exports as worker } from 'cloudflare:workers';
import { site } from './catalog';

export const db = connectDatabase(site, (name) => worker.PackageDatabase.getByName(name));
