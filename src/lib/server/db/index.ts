import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import * as schema from './schema';
import { env } from '$env/dynamic/private';
import { prepareDatabase } from './migrate';

if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

export const client = createClient({ url: env.DATABASE_URL });

export const db = drizzle(client, { schema });

let ready: Promise<unknown> | undefined;

/** To await before any query: brings the database to the current schema, once. */
export function databaseReady() {
    return ready ??= prepareDatabase(client).catch((error) => {
        ready = undefined;
        throw error;
    });
}
