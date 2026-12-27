import { cloudflare } from '@cloudflare/vite-plugin';
import tailwind from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
	resolve: { tsconfigPaths: true },
	worker: { format: 'es' },
	plugins: [cloudflare({ viteEnvironment: { name: 'ssr' } }), tanstackStart(), react({ compiler: true }), tailwind()],
});
