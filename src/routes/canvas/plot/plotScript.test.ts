import { expect, test } from 'vitest';
import { readPlot } from './plotScript';

test('reads functions, numbers and points', () => {
    const { curves, points } = readPlot('a = 2\nf(x) = a x^2\n\ng(t) = f(t) - 1\ny = 3x\nsin(x)\nA = (1, f(1))\n(0, 0)');
    expect(curves.map(({ name }) => name)).toEqual(['f', 'g', undefined, undefined]);
    expect(curves.map(({ f }) => f(1))).toEqual([2, 1, 3, Math.sin(1)]);
    expect(points).toEqual([{ at: [1, 2], name: 'A' }, { at: [0, 0], name: undefined }]);
});

test('measures areas and sums', () => {
    const { areas, sums } = readPlot('f(x) = x^2\nI = Intégrale(f, 0, 3)\ns = SommeInférieure(f, 0, 3, 3)\nS = sommesuperieure(f; 0; 3; 3)\nSommeGauche(x, 0, 1, 2)');
    expect(areas[0].label).toBe('I = 9');
    expect(sums.map(({ label }) => label)).toEqual(['s = 5', 'S = 14', undefined]);
    expect(sums[3 - 1].heights).toEqual([0, 0.5]);
    expect(areas[0].color).toBe(0); // as its function
});

test('a tangent is given by a number or by a point, in both orders', () => {
    for (const line of ['Tangente(2, f)', 'Tangente(A, f)', 'tangente(f, 2)']) {
        const [{ at, slope }] = readPlot(`f(x) = x^2\nA = (2, 4)\n${line}`).tangents;
        expect(at).toEqual([2, 4]);
        expect(slope).toBeCloseTo(4, 5);
    }
});

test('chooses what is seen', () => {
    expect(readPlot('x^2')).toMatchObject({ x: [-5, 5] });
    const { x, y } = readPlot('1/x');
    expect(y[1] - y[0]).toBeLessThan(3 * (x[1] - x[0]));
    expect(readPlot('x^2\n-1 <= x ≤ 4\n0 < y < 9')).toMatchObject({ x: [-1, 4], y: [0, 9] });
    for (const text of ['0x', 'ln(x)', '1000 sin(x)', 'e^(x^2)', 'sqrt(-1-x^2)', 'x^100']) {
        const { y: [low, high] } = readPlot(text);
        expect(high).toBeGreaterThan(low);
        expect(Math.max(-low, high)).toBeLessThanOrEqual(1e6);
    }
});

test.each([
    ['f(x) = x\nf(x) = 2', 'ligne 2 du graphe, « f » est déjà défini'], ['e = 2', 'déjà un sens'], ['f(x) = f(x)', 'inconnu'], ['a = 2', 'rien à dessiner'], ['2+2', 'rien à dessiner'],
    ['', 'rien à dessiner'], ['x^2+y^2 = 4', 'pas encore'], ['Intégrale(x, 0)', 'Intégrale(f, 0, 2)'], ['SommeGauche(x, 0, 1, 1000)', 'de 1 à 200'], ['Tangente(0, ln(x))', 'pas de tangente'],
    ['5 <= x <= 1', 'vide'], ['x < 3', 'sous la forme'], ['0 <= x <= 10^9', 'valeur utilisable'], ['x\n'.repeat(60), 'au plus 50']
])('explains what is wrong in %j', (text, message) => expect(() => readPlot(text)).toThrow(message));
