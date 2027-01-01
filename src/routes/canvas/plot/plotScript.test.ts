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
    ['', 'rien à dessiner'], ['2 = 3', 'ni x ni y'], ["f(x) = x\nf'(x) = 1", 'ne se définit pas'], ['Cercle((0, 0), 0)', 'positif'], ['Segment(A, (1, 1))', "« A » n'est pas un point"], ['Polygone((0, 0), (1, 1))', 'trois points'],
    ['(1, 2), x > 0', 'seules les courbes'], ['f(x) = x, 0 < y < 1', 'porte sur x'], ['x < x^2', 'doit être un nombre'], ['x^2, 0 < x > 1', 'sous la forme'], ['f(x) = x, 0 < x < 1\ng(x) = Intégrale(f, 0', 'pas de sens'], ['Intégrale(x, 0)', 'Intégrale(f, 0, 2)'], ['SommeGauche(x, 0, 1, 1000)', 'de 1 à 200'], ['Tangente(0, ln(x))', 'pas de tangente'],
    ['5 <= x <= 1', 'vide'], ['x < 3', 'sous la forme'], ['0 <= x <= 10^9', 'valeur utilisable'], ['x\n'.repeat(60), 'au plus 50']
])('explains what is wrong in %j', (text, message) => expect(() => readPlot(text)).toThrow(message));

test('a curve may hold on an interval only', () => {
    const { x, curves: [f, g, h] } = readPlot('f(x) = x^2, 0 <= x <= 2\ng(x) = f(x) + 1\nln(x), x < 1');
    expect([f.domain, f.f(2), f.f(3), g.f(3)]).toEqual([[0, 2], 4, NaN, NaN]);
    expect(h.domain).toEqual([-Infinity, 1]);
    expect(x[1]).toBeLessThan(5);
    expect(readPlot('f(x) = x, 0 <= x <= 0.3\nI = Intégrale(f, 0, 0.3)').areas[0].label).toBe('I = 0.045');
    expect(readPlot('x, 3 >= x > 1').curves[0].domain).toEqual([1, 3]);
});

test('a derivative is named after itself', () => {
    const { curves } = readPlot("f(x) = x^2\nf'(x)\ng(x) = 2f'(x)");
    expect(curves.map(({ name }) => name)).toEqual(['f', "f'", 'g']);
    expect(curves[2].f(3)).toBeCloseTo(12, 5);
    expect(readPlot("f(x) = x^2\nI = Intégrale(f', 0, 3)").areas[0].label).toBe('I = 9');
});

test('equations and circles are seen whole, with the same unit on both axes', () => {
    for (const text of ['x^2 + y^2 = 4', 'Cercle((0, 0), 2)', 'A = (0, 2)\nO = (0, 0)\nc = Cercle(O, A)', '(x-20)^2 + y^2 = 9', 'x^2+y^2 = 4\n-3 <= x <= 3', 'x^2+y^2 = 4\n-3 <= y <= 3']) {
        const { x, y } = readPlot(text), isFar = text.includes('20');
        expect((x[1] - x[0]) / (y[1] - y[0])).toBeCloseTo(1.5, 5);
        expect(Math.min(x[1] - (isFar ? 23 : 2), y[1] - 2, -2 - y[0])).toBeGreaterThan(-1e-6);
    }
    expect(readPlot('sin(x) = cos(y)').equations).toHaveLength(1);
    expect(readPlot('x y = 1').x).toEqual([-5, 5]);
    expect(readPlot('x = 3, 0 < y < 2').equations[0].within).toEqual({ x: [-Infinity, Infinity], y: [0, 2] });
});

test('draws segments, lines and polygons', () => {
    const { shapes, lines } = readPlot('A = (0, 0)\nB = (2, 0)\ns = Segment(A, B)\nDroite(A, (1, 1))\nPolygone(A, B, (1, 3))');
    expect(shapes).toMatchObject([{ path: [[0, 0], [2, 0]], name: 's', nameAt: [1, 0] }, { isFilled: true, nameAt: [1, 1] }]);
    expect(lines).toHaveLength(1);
});

test('measures the area between two curves', () => {
    const { areas, curves } = readPlot('f(x) = x\ng(x) = x^2\nI = Intégrale(f, g, 0, 1)');
    expect(areas).toMatchObject([{ label: 'I = 0.1667', color: 0 }]);
    expect(areas[0].g).toBe(curves[1].f);
    expect(() => readPlot('Intégrale(x, 0, 1, 2, 3)')).toThrow('écrivez');
});
