import { createNpmWorker } from '@graindoc/npm/browser';
import { minimumRelease } from '../queries';
import DatabaseWorker from './database.worker?worker';

const worker = createNpmWorker(() => new DatabaseWorker({ name: 'Graindoc npm' }));
export const store = worker.store({ name: 'discord-api-v1', minimumRelease });
