import { describe, expect, it } from 'vitest';
import { matchesChooserSearch } from './ChooserSearch';

describe('matchesChooserSearch (AIR FurniView)', () => {
    it('finds a furni by every word, in any order', () => {
        expect(matchesChooserSearch('Green Dragon Lamp', 'lamp green', true)).toBe(true);
        expect(matchesChooserSearch('Green Dragon Lamp', '  DRAG  ', true)).toBe(true);
        expect(matchesChooserSearch('Green Dragon Lamp', 'lamp red', true)).toBe(false);
        expect(matchesChooserSearch('Green Dragon Lamp', '', true)).toBe(true);
    });

    it('looks for the typed text as a whole in the user list', () => {
        expect(matchesChooserSearch('Mr Henk', 'mr h', false)).toBe(true);
        expect(matchesChooserSearch('Mr Henk', 'henk mr', false)).toBe(false);
        expect(matchesChooserSearch('Mr Henk', '', false)).toBe(true);
    });
});
