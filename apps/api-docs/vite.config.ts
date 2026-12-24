import { cloudflare } from '@cloudflare/vite-plugin';
import { referencePages, referencePins } from '@graindoc/server/build';
import tailwind from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { pins } from './src/catalog.ts';

export default defineConfig({
	resolve: { tsconfigPaths: true },
	worker: { format: 'es' },
	plugins: [
		referencePins(pins, { emitIndex: false }),
		cloudflare({ viteEnvironment: { name: 'ssr' } }),
		tanstackStart(referencePages(pins)),
		react({ compiler: true }),
		tailwind(),
	],
});
