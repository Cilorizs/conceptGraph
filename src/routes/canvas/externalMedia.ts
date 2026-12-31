/**
 * An image or a sound from another site tells that site who opens the database, and when.
 * They are only loaded once the user agrees, for each imported database.
 */
const ALLOWED_KEY = 'externalMedia';
let allowed = false;
let onBlocked = () => {};

/** `callback` is called when a node shows that a media was blocked. */
export function watchExternalMedia(databaseId: string, callback: () => void) {
    allowed = localStorage.getItem(ALLOWED_KEY) === databaseId;
    onBlocked = callback;
}

export function allowExternalMedia(databaseId: string) {
    localStorage.setItem(ALLOWED_KEY, databaseId);
    allowed = true;
}

/** The other site a media comes from, null when it comes from the page or from the database itself. */
export function getExternalHost(source: string, page = location.href): string | null {
    let url: URL;
    try {
        url = new URL(source, page);
    } catch {
        return 'adresse invalide';
    }
    if (url.protocol === 'data:' || url.origin === new URL(page).origin) return null;
    return url.host || url.protocol;
}

/** The media, or a text in its place when it is blocked. */
export function checkMedia(media: HTMLImageElement | HTMLAudioElement, source: string): HTMLElement {
    const host = getExternalHost(source);
    if (host === null || allowed) {
        media.src = source;
        return media;
    }
    const notice = document.createElement('span');
    notice.textContent = `${media instanceof HTMLImageElement ? 'Image' : 'Son'} externe : ${host}`;
    onBlocked();
    return notice;
}
