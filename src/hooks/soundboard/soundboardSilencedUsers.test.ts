import { describe, expect, it } from 'vitest';
import { addSilencedUserId, normalizeSilencedUserIds, normalizeSilencedUserNames, removeSilencedUserId } from './soundboardSilencedUsers';

describe('soundboard silenced users', () => {
    it('keeps positive unique integer ids only', () => {
        expect(normalizeSilencedUserIds([3, 3, -1, 0, 1.5, '4', 7])).toEqual([3, 7]);
        expect(normalizeSilencedUserIds('nope')).toEqual([]);
    });

    it('adds a user once', () => {
        expect(addSilencedUserId([1, 2], 3)).toEqual([1, 2, 3]);
        expect(addSilencedUserId([1, 2, 3], 2)).toEqual([1, 2, 3]);
    });

    it('stops growing at the limit', () => {
        const full = Array.from({ length: 200 }, (_, index) => index + 1);

        expect(addSilencedUserId(full, 201)).toHaveLength(200);
    });

    it('removes one user', () => {
        expect(removeSilencedUserId([1, 2, 3], 2)).toEqual([1, 3]);
    });

    it('keeps only the names of muted users', () => {
        expect(normalizeSilencedUserNames({ 1: ' tester ', 2: 'gone', 3: 4 }, [1, 3])).toEqual({ 1: 'tester' });
        expect(normalizeSilencedUserNames([], [1])).toEqual({});
    });
});

