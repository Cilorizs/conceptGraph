import { expect, test } from 'vitest';
import { cssClassName, DEFAULT_STYLE, joinAlpha, parseCss, parseHex, splitAlpha } from './classStyle';

test('reads the CSS that was written by hand', () => {
    expect(parseCss('')).toEqual(DEFAULT_STYLE);
    expect(parseCss('border:9px solid rgb(64,255,128);\nbackground-color:rgb(128 255 128 / 50%);\ncolor: #001600;'))
        .toEqual({ background: '#80ff8080', color: '#001600', borderColor: '#40ff80', borderWidth: 9, borderRadius: 20 });
    expect(parseCss('/* a: b; */ BACKGROUND: Teal; border-color: #f00; border-width: 3px; border-style: solid; font-weight: 700'))
        .toEqual({ background: '#008080ff', color: '#000000', borderColor: '#ff0000', borderWidth: 3, borderRadius: 20 });
    expect(parseCss('border: none; border-width: 4px; background: transparent').borderWidth).toBe(0);
    expect(['border-radius: 4px', 'border-radius: 900px', 'border-radius: 50%'].map((css) => parseCss(css).borderRadius)).toEqual([4, 100, 20]);
    expect(parseCss('background: transparent').background).toBe('#00000000');
    expect(parseCss('background: url(a.png); color: nothing')).toEqual(DEFAULT_STYLE);
});

test('the opacity goes to the last two digits and back', () => {
    for (let opacity = 0; opacity <= 100; opacity++) expect(splitAlpha(joinAlpha('#12ab9f', opacity))).toEqual({ rgb: '#12ab9f', opacity });
});

test('reads the typed colors', () => {
    expect([' #ABC', '123456', '#12345', 'red'].map(parseHex)).toEqual(['#aabbcc', '#123456', undefined, undefined]);
});

test('two names never share a CSS class', () => {
    const names = ['main', 'text', 'à revoir', 'a.b', 'a_b', 'a b', 'a_46_b', '1'];
    expect(new Set(names.map(cssClassName)).size).toBe(names.length);
    for (const name of names) expect(cssClassName(name)).toMatch(/^[a-z][\w-]*$/i);
});
