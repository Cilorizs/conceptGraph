import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { createTables, loadGraph } from './graphStore';
import { checkDatabase, InvalidDatabaseError, prepareDatabase } from './migrate';

/**
 * The database lives in the browser of the user, as the bytes of an SQLite file kept in IndexedDB.
 * The server never sees it. It comes from a file of the user's computer, and goes back to one.
 */
type StoredDatabase = {
    /** Changes with each import: a page left open on the former database must not write in the new one. */
    id: string;
    fileName: string;
    bytes: Uint8Array;
    /** Whether the user has a file with the same content. */
    exported: boolean;
};

const STORE = 'files', KEY = 'current';
const NEW_FILE_NAME = 'conceptGraph.db';
const SQLITE_HEADER = 'SQLite format 3\0';

let sqlJs: Promise<SqlJsStatic> | undefined;
const loadSqlJs = () => sqlJs ??= initSqlJs({ locateFile: () => wasmUrl });

let connection: Promise<IDBDatabase> | undefined;
const connect = () => connection ??= new Promise((resolve, reject) => {
    // The former name of the application: another one would lose the databases already stored.
    const request = indexedDB.open('concept', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

/**
 * Replaces the stored database by what `change` returns, or keeps it when it returns nothing.
 * Reads and writes in one transaction, so that two tabs never overwrite each other's changes.
 */
async function transact(change: (stored: StoredDatabase | undefined) => StoredDatabase | undefined) {
    const transaction = (await connect()).transaction(STORE, 'readwrite');
    const store = transaction.objectStore(STORE);
    return new Promise<StoredDatabase | undefined>((resolve, reject) => {
        let result: StoredDatabase | undefined, failure: unknown;
        const request = store.get(KEY);
        request.onsuccess = () => {
            try {
                const changed = change(request.result);
                if (changed) store.put(changed, KEY);
                result = changed ?? request.result;
            } catch (error) {
                failure = error;
                transaction.abort();
            }
        };
        transaction.oncomplete = () => resolve(result);
        transaction.onabort = () => reject(failure ?? transaction.error);
    });
}

function withDatabase<Result>(SQL: SqlJsStatic, bytes: Uint8Array | undefined, use: (db: Database) => Result): Result {
    const db = new SQL.Database(bytes);
    try {
        return use(db);
    } finally {
        db.close();
    }
}

const newId = () => `${Date.now()}-${Math.random()}`;

const createDatabase = (SQL: SqlJsStatic): StoredDatabase => ({
    id: newId(), fileName: NEW_FILE_NAME, exported: true,
    bytes: withDatabase(SQL, undefined, (db) => { createTables(db); return db.export(); })
});

/** The stored database, or a new one on the first visit. */
export async function loadDatabase() {
    const SQL = await loadSqlJs();
    const stored = (await transact((stored) => stored ? undefined : createDatabase(SQL)))!;
    const graph = withDatabase(SQL, stored.bytes, (db) => { prepareDatabase(db); return loadGraph(db); });
    return { ...graph, database: { id: stored.id, fileName: stored.fileName, exported: stored.exported } };
}

/** Another tab imported a database: this page shows one that is no longer stored. */
export class ReplacedDatabaseError extends Error {}

function assertCurrent(stored: StoredDatabase | undefined, id: string): asserts stored is StoredDatabase {
    if (stored?.id !== id) throw new ReplacedDatabaseError('Another database was imported in the meantime');
}

/**
 * All or nothing: after an error the stored database is unchanged.
 * `minor` changes are not worth telling the user to export the database again.
 */
export async function updateDatabase(id: string, change: (db: Database) => void, minor = false) {
    const SQL = await loadSqlJs();
    await transact((stored) => {
        assertCurrent(stored, id);
        const bytes = withDatabase(SQL, stored.bytes, (db) => {
            prepareDatabase(db);
            db.run('BEGIN'); // otherwise each row is written on its own, which is far slower
            change(db);
            db.run('COMMIT');
            return db.export();
        });
        return { ...stored, bytes, exported: minor && stored.exported };
    });
}

/** Replaces the stored database by an empty one. The page must then be reloaded. */
export async function resetDatabase() {
    const SQL = await loadSqlJs();
    await transact(() => createDatabase(SQL));
}

/** Replaces the stored database by a file of the user. The page must then be reloaded. */
export async function importDatabase(file: File) {
    const SQL = await loadSqlJs();
    const original = new Uint8Array(await file.arrayBuffer());
    if (new TextDecoder().decode(original.subarray(0, SQLITE_HEADER.length)) !== SQLITE_HEADER) throw new InvalidDatabaseError("ce n'est pas un fichier SQLite");
    const bytes = withDatabase(SQL, original, (db) => {
        checkDatabase(db);
        prepareDatabase(db);
        loadGraph(db); // everything must be readable before the current database is replaced
        return db.export();
    });
    await transact(() => ({ id: newId(), fileName: file.name, bytes, exported: true }));
    // Asks the browser not to free this space by itself. It may refuse.
    await navigator.storage?.persist?.().catch(() => false);
}

/** Downloads the stored database. */
export async function exportDatabase(id: string) {
    const stored = (await transact((stored) => {
        assertCurrent(stored, id);
        return { ...stored, exported: true };
    }))!;
    const url = URL.createObjectURL(new Blob([stored.bytes as Uint8Array<ArrayBuffer>], { type: 'application/vnd.sqlite3' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = stored.fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
