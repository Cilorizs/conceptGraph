import { expect, test } from 'vitest';
import { parseFormula, type Names } from './formula';

const names = (): Names => ({ numbers: new Map([['a', 3], ['b', 5]]), functions: new Map([['f', { evaluate: (x: number) => x + 1, usesX: true, cost: 1 }]]) });
const value = (source: string, x = 2) => parseFormula(source, names()).evaluate(x);

test.each([
    ['1+2*3', 7], ['2^3^2', 512], ['-x^2', -4], ['2^-1', 0.5], ['8/4/2', 1], ['5-3-1', 1], ['(1+2)(3+4)', 21],
    ['2x', 4], ['3x^2', 12], ['ax', 6], ['abx', 30], ['2a(x+1)', 18], ['x²+x³', 12], ['2·3÷6', 1],
    ['|x-5|', 3], ['2|x-5|x', 12], ['|-3|+|(-2)|', 5], ['|2-|x-9||', 5], ['√4', 2], ['√(x+2)x', 4], ['√2x', 2 * Math.SQRT2],
    ['e^x', Math.E ** 2], ['ln(e)', 1], ['2π', 2 * Math.PI], ['sin 2x', Math.sin(4)], ['2 sin x cos x', Math.sin(4)], ['sin^2(x)+cos²(x)', 1],
    ['f(x)', 3], ['f(f(x))', 4], ['2f(3)', 8]
])('%s', (source, expected) => expect(value(source)).toBeCloseTo(expected, 10));

test('knows what depends on x', () => {
    expect(parseFormula('f(2)+a', names()).usesX).toBe(false);
    expect(parseFormula('f(x)', names()).usesX).toBe(true);
    expect(parseFormula('2t', names(), 't').evaluate(4)).toBe(8);
});

test.each([
    ['1+', 'incomplète'], ['(1+2', '« ) »'], ['2+*3', 'place'], ['foo(x)', 'inconnu'], ['f', '(x)'], ['x$2', '$'], ["f'(x)", 'dérivées'],
    ['window.alert(1)', 'sens'], ['constructor', 'inconnu'], ['__proto__', 'sens'], ['toString(x)', 'inconnu'], ['x['.repeat(3), 'sens'], ['1'.repeat(600), 'longue']
])('refuses %s', (source, message) => expect(() => value(source)).toThrow(message));

test('refuses what would take too long', () => {
    const known = names();
    expect(() => {
        for (let i = 0; i < 40; i++) known.functions.set('f', parseFormula('f(x)+f(x)', known));
    }).toThrow('trop de calculs');
});
