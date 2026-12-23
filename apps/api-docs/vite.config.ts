import { cloudflare } from '@cloudflare/vite-plugin';
import { compiler, referencePages, referencePins } from '@graindoc/reference/build';
import tailwind from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { pins } from './src/catalog.ts';

export default defineConfig({
	worker: { format: 'es' },
	define: {
		__EXTRACTOR__: JSON.stringify(compiler),
	},
	plugins: [
		referencePins(pins, { emitIndex: false }),
		cloudflare({ viteEnvironment: { name: 'ssr' } }),
		tanstackStart(referencePages(pins)),
		react({ compiler: true }),
		tailwind(),
	],
});
