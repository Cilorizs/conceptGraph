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

/** To call before showing a text that the user did not write nor import: its images wait for a new agreement. */
export function forbidExternalMedia() {
    localStorage.removeItem(ALLOWED_KEY);
    allowed = false;
}

/** The other site a media comes from, null when it comes from the page or from the database itself. */
export function getExternalHost(source: string, page = location.href): string | null {
    if (/^data:/i.test(source)) return null; // it may be too long to be parsed for nothing
    let url: URL;
    try {
        url = new URL(source, page);
    } catch {
        return 'adresse invalide';
    }
    if (url.origin === new URL(page).origin) return null;
    return url.host || url.protocol;
}

/** Returns the media, or a text in its place when it is blocked. */
export type MediaCheck = (media: HTMLImageElement | HTMLAudioElement, source: string) => HTMLElement;

export const checkMedia: MediaCheck = (media, source) => {
    const host = getExternalHost(source);
    if (host === null || allowed) {
        media.src = source;
        return media;
    }
    onBlocked();
    return createNotice(media, host);
};

/** For a text being edited: among the media of other sites, only loads those that the saved text already shows. */
export const checkMediaOf = (savedText: string): MediaCheck => (media, source) => {
    const host = getExternalHost(source);
    if (host === null || (allowed && savedText.split(/[\s"'()<>]+/).includes(source))) {
        media.src = source;
        return media;
    }
    return createNotice(media, host);
};

function createNotice(media: HTMLElement, host: string) {
    const notice = document.createElement('span');
    notice.textContent = `${media instanceof HTMLImageElement ? 'Image' : 'Son'} externe : ${host}`;
    return notice;
}
