import { loadDatabase } from '$lib/db/browserDatabase';
import type { PageLoad } from './$types';

// The database is in the browser: the server has nothing to render.
export const ssr = false;
export const prerender = true;

export const load : PageLoad = () => loadDatabase();
