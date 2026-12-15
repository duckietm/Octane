import { describe, expect, it } from 'vitest';
import { findBadgeCodeWithId, replaceBadgeCode } from './inventoryBadgeCodes';

// An achievement level-up keeps the badge's id under the next level's code and the server sends only the new badge:
// the old level stayed listed and worn, and the next wear change took the new level off.
describe('received badge bookkeeping', () => {
    it('finds the previous level by the badge id', () => {
        const ids = new Map([
            ['ACH_Login1', 7],
            ['ADM', 3]
        ]);

        expect(findBadgeCodeWithId(ids, 7, 'ACH_Login2')).toBe('ACH_Login1');
        expect(findBadgeCodeWithId(ids, 9, 'NEW01')).toBeNull();
        expect(findBadgeCodeWithId(ids, 3, 'ADM')).toBeNull();
        expect(findBadgeCodeWithId(ids, 0, 'X')).toBeNull();
    });

    it('puts the new level in the place of the old one', () => {
        expect(replaceBadgeCode(['ADM', 'ACH_Login1', 'HC1'], 'ACH_Login1', 'ACH_Login2', true)).toEqual(['ADM', 'ACH_Login2', 'HC1']);
    });

    it('adds a new badge first when unseen, last otherwise, and never twice', () => {
        expect(replaceBadgeCode(['ADM'], null, 'NEW01', true)).toEqual(['NEW01', 'ADM']);
        expect(replaceBadgeCode(['ADM'], null, 'NEW01', false)).toEqual(['ADM', 'NEW01']);
        expect(replaceBadgeCode(['ADM', 'NEW01'], null, 'NEW01', false)).toEqual(['ADM', 'NEW01']);
    });
});
