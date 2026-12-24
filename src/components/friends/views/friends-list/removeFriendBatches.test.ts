import { describe, expect, it } from 'vitest';
import { removeFriendBatches } from './removeFriendBatches';

describe('removeFriendBatches', () => {
    it('cuts a long selection into packets of at most 100 and loses nobody', () => {
        const ids = Array.from({ length: 250 }, (_, index) => index + 1);
        const batches = removeFriendBatches(ids);

        expect(batches.map((batch) => batch.length)).toEqual([100, 100, 50]);
        expect(batches.flat()).toEqual(ids);
        expect(removeFriendBatches([])).toEqual([]);
    });
});
