import { describe, expect, it } from 'vitest';
import { chatlineMatches } from './chatlogFilter';

describe('chatlineMatches', () => {
    it('matches a single line the way the evidence list filters it', () => {
        expect(chatlineMatches('alice', 'hello there', 'ALI')).toBe(true);
        expect(chatlineMatches('alice', 'hello there', 'there')).toBe(true);
        expect(chatlineMatches('alice', 'hello there', 'bob')).toBe(false);
        expect(chatlineMatches('alice', 'hello there', '  ')).toBe(true);
    });
});
