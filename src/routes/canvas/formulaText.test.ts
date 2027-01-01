import { expect, test } from 'vitest';
import { formulasToText, formulaToText } from './formulaText';

test('writes a formula with the letters and signs of a plain text', () => {
    expect(formulaToText('\\displaystyle \\int_a^b f\'(x)\\,dx=f(b)-f(a)')).toBe("∫ₐᵇ f'(x) dx=f(b)-f(a)");
    expect(formulaToText('\\frac{n(n+1)}2')).toBe('(n(n+1))/2');
    expect(formulaToText('\\frac43\\pi R^3')).toBe('4/3πR³');
    expect(formulaToText('x\\in\\mathbb{R}')).toBe('x∈ℝ');
    expect(formulaToText('e^{-x^2/2}')).toBe('e^(-x²/2)');
    expect(formulaToText('\\cos x+\\sin^2x')).toBe('cos x+sin²x');
    expect(formulaToText('\\left[F\\right]_a^b')).toBe('[F]ₐᵇ');
    expect(formulaToText('\\sqrt{1+x}')).toBe('√(1+x)');
});

test('never fails on an unfinished or unknown formula', () => {
    for (const formula of ['', '{', '}', '\\', '\\frac', '\\frac{a', 'x^', '^', '\\constructor x', '\\sqrt']) expect(() => formulaToText(formula)).not.toThrow();
    expect(formulaToText('\\constructor x')).toBe('x');
});

test('only changes the formulas of a text', () => {
    expect(formulasToText('La **dérivée** de $x^2$ vaut :\n\n$$2x$$')).toBe('La **dérivée** de x² vaut :\n\n2x');
    expect(formulasToText('Un prix de 5 $ seul')).toBe('Un prix de 5 $ seul');
});
