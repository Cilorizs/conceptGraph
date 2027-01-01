import type { Class } from './schema';

export type ClassStyle = Omit<Class, 'name' | 'position'>;

/** The style of a class that defines nothing: the one of a bare node. */
export const DEFAULT_STYLE: ClassStyle = { background: '#ffffffff', color: '#000000', borderColor: '#000000', borderWidth: 0, borderRadius: 20 };

/** The look of a class that the user has just created. */
export const NEW_CLASS_STYLE: ClassStyle = { background: '#fff9efff', color: '#33261d', borderColor: '#d8c7ae', borderWidth: 4, borderRadius: 35 };

export const MAX_BORDER_WIDTH = 40;
/** Enough for a card with one line of text to have round ends. */
export const MAX_BORDER_RADIUS = 100;

/** The class of the new nodes, and of those whose class is deleted. It keeps its name and cannot be deleted. */
export const DEFAULT_CLASS = 'default';

/** The CSS class of a class of nodes. Its name can be anything, even the one of a class of the page. */
export const cssClassName = (name: string) => 'class-' + name.replace(/[^a-zA-Z0-9-]/g, (character) => `_${character.charCodeAt(0)}_`);

export const toCss = ({ background, color, borderColor, borderWidth, borderRadius }: ClassStyle) =>
    `background-color: ${background}; color: ${color}; border: ${borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : 'none'}; border-radius: ${borderRadius}px;`;

/** Splits `#rrggbbaa` into what a color input understands and an opacity from 0 to 100. */
export function splitAlpha(color: string) {
    const alpha = parseInt(color.slice(7, 9) || 'ff', 16);
    return { rgb: color.slice(0, 7), opacity: Math.round((alpha / 255) * 100) };
}

const hexByte = (value: number) => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, '0');
export const joinAlpha = (rgb: string, opacity: number) => rgb + hexByte((opacity / 100) * 255);

/** Reads what the user types as `#rgb` or `#rrggbb`, with or without the `#`. */
export function parseHex(text: string): string | undefined {
    const digits = text.trim().replace(/^#/, '').toLowerCase();
    if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/.test(digits)) return undefined;
    return '#' + (digits.length === 3 ? digits.replace(/./g, '$&$&') : digits);
}

// The classes used to be written in CSS by the user. What follows reads the part of it that is still editable.

const NAMED_COLORS = new Map(`
aliceblue f0f8ff, antiquewhite faebd7, aqua 00ffff, aquamarine 7fffd4, azure f0ffff, beige f5f5dc, bisque ffe4c4, black 000000, blanchedalmond ffebcd,
blue 0000ff, blueviolet 8a2be2, brown a52a2a, burlywood deb887, cadetblue 5f9ea0, chartreuse 7fff00, chocolate d2691e, coral ff7f50,
cornflowerblue 6495ed, cornsilk fff8dc, crimson dc143c, cyan 00ffff, darkblue 00008b, darkcyan 008b8b, darkgoldenrod b8860b, darkgray a9a9a9,
darkgreen 006400, darkgrey a9a9a9, darkkhaki bdb76b, darkmagenta 8b008b, darkolivegreen 556b2f, darkorange ff8c00, darkorchid 9932cc, darkred 8b0000,
darksalmon e9967a, darkseagreen 8fbc8f, darkslateblue 483d8b, darkslategray 2f4f4f, darkslategrey 2f4f4f, darkturquoise 00ced1, darkviolet 9400d3,
deeppink ff1493, deepskyblue 00bfff, dimgray 696969, dimgrey 696969, dodgerblue 1e90ff, firebrick b22222, floralwhite fffaf0, forestgreen 228b22,
fuchsia ff00ff, gainsboro dcdcdc, ghostwhite f8f8ff, gold ffd700, goldenrod daa520, gray 808080, green 008000, greenyellow adff2f, grey 808080,
honeydew f0fff0, hotpink ff69b4, indianred cd5c5c, indigo 4b0082, ivory fffff0, khaki f0e68c, lavender e6e6fa, lavenderblush fff0f5, lawngreen 7cfc00,
lemonchiffon fffacd, lightblue add8e6, lightcoral f08080, lightcyan e0ffff, lightgoldenrodyellow fafad2, lightgray d3d3d3, lightgreen 90ee90,
lightgrey d3d3d3, lightpink ffb6c1, lightsalmon ffa07a, lightseagreen 20b2aa, lightskyblue 87cefa, lightslategray 778899, lightslategrey 778899,
lightsteelblue b0c4de, lightyellow ffffe0, lime 00ff00, limegreen 32cd32, linen faf0e6, magenta ff00ff, maroon 800000, mediumaquamarine 66cdaa,
mediumblue 0000cd, mediumorchid ba55d3, mediumpurple 9370db, mediumseagreen 3cb371, mediumslateblue 7b68ee, mediumspringgreen 00fa9a,
mediumturquoise 48d1cc, mediumvioletred c71585, midnightblue 191970, mintcream f5fffa, mistyrose ffe4e1, moccasin ffe4b5, navajowhite ffdead,
navy 000080, oldlace fdf5e6, olive 808000, olivedrab 6b8e23, orange ffa500, orangered ff4500, orchid da70d6, palegoldenrod eee8aa, palegreen 98fb98,
paleturquoise afeeee, palevioletred db7093, papayawhip ffefd5, peachpuff ffdab9, peru cd853f, pink ffc0cb, plum dda0dd, powderblue b0e0e6,
purple 800080, rebeccapurple 663399, red ff0000, rosybrown bc8f8f, royalblue 4169e1, saddlebrown 8b4513, salmon fa8072, sandybrown f4a460,
seagreen 2e8b57, seashell fff5ee, sienna a0522d, silver c0c0c0, skyblue 87ceeb, slateblue 6a5acd, slategray 708090, slategrey 708090, snow fffafa,
springgreen 00ff7f, steelblue 4682b4, tan d2b48c, teal 008080, thistle d8bfd8, tomato ff6347, turquoise 40e0d0, violet ee82ee, wheat f5deb3,
white ffffff, whitesmoke f5f5f5, yellow ffff00, yellowgreen 9acd32
`.trim().split(/,\s*/).map((entry) => entry.split(' ') as [string, string]));

/** A CSS color as `#rrggbbaa`. */
function parseCssColor(text: string): string | undefined {
    const color = text.toLowerCase();
    if (color === 'transparent') return '#00000000';
    const named = NAMED_COLORS.get(color);
    if (named) return `#${named}ff`;
    if (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(color)) {
        const digits = color.length < 6 ? color.slice(1).replace(/./g, '$&$&') : color.slice(1);
        return '#' + digits.padEnd(8, 'f');
    }
    const channels = /^rgba?\((.*)\)$/.exec(color)?.[1].match(/[\d.]+%?/g);
    if (!channels || channels.length < 3) return undefined;
    const read = (channel: string, max: number) => parseFloat(channel) * (channel.endsWith('%') ? max / 100 : 1);
    const [r, g, b, a = '1'] = channels;
    return '#' + [r, g, b].map((channel) => hexByte(read(channel, 255))).join('') + hexByte(255 * read(a, 1));
}

/** Keeps a style read from a file from being anything else than colors and a width: it ends up in the CSS of the page. */
export function cleanStyle({ background, color, borderColor, borderWidth, borderRadius }: Record<keyof ClassStyle, unknown>): ClassStyle {
    const read = (value: unknown, otherwise: string) => parseCssColor(String(value))?.slice(0, otherwise.length) ?? otherwise;
    return {
        background: read(background, DEFAULT_STYLE.background),
        color: read(color, DEFAULT_STYLE.color),
        borderColor: read(borderColor, DEFAULT_STYLE.borderColor),
        borderWidth: Math.min(MAX_BORDER_WIDTH, Math.max(0, Number(borderWidth) || 0)),
        borderRadius: Number.isFinite(Number(borderRadius)) ? Math.min(MAX_BORDER_RADIUS, Math.max(0, Number(borderRadius))) : DEFAULT_STYLE.borderRadius
    };
}

/** Converts the CSS of a class. The properties other than the colors and the border are lost. */
export function parseCss(css: string): ClassStyle {
    const style = { ...DEFAULT_STYLE };
    let hasLine = false;
    for (const declaration of css.replace(/\/\*[^]*?\*\//g, '').split(';')) {
        const colon = declaration.indexOf(':');
        const property = declaration.slice(0, colon).trim().toLowerCase();
        const values = declaration.slice(colon + 1).replace('!important', '').match(/[\w-]+\([^)]*\)|[^\s]+/g) ?? [] as string[];
        const color = values.map(parseCssColor).find(Boolean);
        const width = values.map((value) => /^([\d.]+)(px)?$/.exec(value)?.[1]).find(Boolean);
        if (property === 'background' || property === 'background-color') style.background = color ?? style.background;
        else if (property === 'border-radius') style.borderRadius = width ? Math.min(MAX_BORDER_RADIUS, Number(width)) : style.borderRadius;
        else if (property === 'color') style.color = color?.slice(0, 7) ?? style.color;
        else if (/^border(-color|-width|-style)?$/.test(property)) {
            style.borderColor = color?.slice(0, 7) ?? style.borderColor;
            if (width) style.borderWidth = Number(width);
            if (property === 'border' || property === 'border-style') hasLine = values.length > 0 && !values.includes('none');
        }
    }
    if (!hasLine) style.borderWidth = 0; // as in CSS, where a border has no line by default
    return style;
}
