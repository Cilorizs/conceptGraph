// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest';
import { DEFAULT_INSTRUCTIONS, getInstructions, setInstructions } from './settings';

beforeEach(() => localStorage.clear());

test('does not save the example of instructions', () => {
    setInstructions('a');
    expect(getInstructions()).toBe('a');
    setInstructions(DEFAULT_INSTRUCTIONS);
    expect(localStorage.length).toBe(0);
});
