import { DATA_ADDRESS } from './canvas/embeddedFiles';

/** A text as it is compared: without case nor accents. */
export function simplify(text : string){
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('œ', 'oe').replaceAll('æ', 'ae');
}

/** What the search reads in a node: not the images nor the sounds, long and full of words by chance. */
export const toSearchable = (data : string | null) => simplify((data ?? '').replace(DATA_ADDRESS, ''));

/** Returns whether a searchable text holds every word of the search, in any order. */
export function createMatcher(search : string) : (searchable : string) => boolean {
    const words = simplify(search).split(/\s+/).filter(Boolean);
    return (searchable) => words.length > 0 && words.every((word) => searchable.includes(word));
}
