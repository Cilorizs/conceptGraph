import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
	plugins: [
        tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
			// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
			// See https://svelte.dev/docs/kit/adapters for more information about adapters.
			adapter: adapter(),

			// The second line of defence against what a database may contain: only the scripts of the application run.
			csp: {
				mode: 'hash',
				directives: {
					'default-src': ['none'],
					'script-src': ['self', 'wasm-unsafe-eval'], // SQLite is in WebAssembly
					'worker-src': ['self'],
					'connect-src': ['self'],
					'style-src': ['self', 'unsafe-inline'], // the formulas and the classes of the nodes
					'font-src': ['self', 'data:'],
					// Those of other sites wait for the user to agree: see externalMedia.ts
					'img-src': ['self', 'data:', 'https:'],
					'media-src': ['self', 'data:', 'https:'],
					'base-uri': ['none'],
					'form-action': ['none']
				}
			}
		}),
	]
});
