import type { Node } from '$lib/db/schema';
import { DATA_ADDRESS } from './embeddedFiles';
import { formulasToText, formulaToText } from './formulaText';

/** The first line of a node, or its title, without any formatting. */
export function nodeName({ type, data }: Pick<Node, 'type' | 'data'>) {
    if (type === 'img') return 'Image';
    if (type === 'audio') return 'Son';
    if (type === 'plot') return 'Graphe';
    if (type === 'latex') return formulaToText(data ?? '') || 'Sans nom';
    const text = data?.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(DATA_ADDRESS, '') ?? '';
    // The signs of Markdown disappear, but not the `_` that a formula keeps before an index.
    const lines = formulasToText(text).replace(/[#*`$]|(?<![^\s(])_|_(?=\s|$)/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
    // « … is equal to: » says nothing without the formula that follows.
    return (lines[0]?.endsWith(':') ? lines.slice(0, 2).join(' ') : lines[0]) || 'Sans nom';
}
