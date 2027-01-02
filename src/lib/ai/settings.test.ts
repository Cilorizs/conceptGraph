// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest';
import { DEFAULT_INSTRUCTIONS, forgetKey, getInstructions, getKey, isKeyRemembered, setInstructions, setKey } from './settings';

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
});

test('only keeps the key in the tab, unless asked otherwise', () => {
    setKey('a', false);
    expect(getKey()).toBe('a');
    expect(localStorage.length).toBe(0);
    setKey('b', true);
    expect([getKey(), isKeyRemembered(), sessionStorage.length]).toEqual(['b', true, 0]);
    setKey('c', false);
    expect([getKey(), isKeyRemembered()]).toEqual(['c', false]);
});

test('forgets the key everywhere', () => {
    setKey('a', true);
    forgetKey();
    expect(getKey()).toBe('');
});

test('does not save the example of instructions', () => {
    setInstructions('a');
    expect(getInstructions()).toBe('a');
    setInstructions(DEFAULT_INSTRUCTIONS);
    expect(localStorage.length).toBe(0);
});
