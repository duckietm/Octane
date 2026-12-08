import { beforeEach, describe, expect, it } from 'vitest';
import { SOUNDBOARD_FEED_LIMIT, useSoundboardFeedStore } from './soundboardFeedStore';

describe('soundboard feed store', () => {
    beforeEach(() => useSoundboardFeedStore.getState().clear());

    it('keeps the newest plays first up to the limit and remembers the last sound', () => {
        const { push } = useSoundboardFeedStore.getState();

        for (let index = 1; index <= SOUNDBOARD_FEED_LIMIT + 2; index++) push({ username: `user${index}`, userId: index, soundName: 'Click', soundId: index });

        const { entries, lastPlayed } = useSoundboardFeedStore.getState();
        expect(entries).toHaveLength(SOUNDBOARD_FEED_LIMIT);
        expect(entries[0].username).toBe(`user${SOUNDBOARD_FEED_LIMIT + 2}`);
        expect(lastPlayed?.soundId).toBe(SOUNDBOARD_FEED_LIMIT + 2);
    });

    it('never reuses a key, not even after the feed was cleared', () => {
        const { push, clear } = useSoundboardFeedStore.getState();
        const first = push({ username: 'tester', userId: 1, soundName: 'Click', soundId: 1 });

        clear();
        const second = push({ username: 'tester', userId: 1, soundName: 'Click', soundId: 1 });

        expect(second).toBeGreaterThan(first);
    });

    it('dismisses a single entry', () => {
        const key = useSoundboardFeedStore.getState().push({ username: 'tester', userId: 1, soundName: 'Click', soundId: 1 });
        useSoundboardFeedStore.getState().push({ username: 'other', userId: 2, soundName: 'Ding', soundId: 2 });

        useSoundboardFeedStore.getState().dismiss(key);
        expect(useSoundboardFeedStore.getState().entries.map((entry) => entry.username)).toEqual(['other']);
    });

    it('counts the same person playing the same pad again instead of stacking lines', () => {
        const { push } = useSoundboardFeedStore.getState();
        const first = push({ username: 'tester', userId: 7, soundName: 'Bell', soundId: 3 });
        const again = push({ username: 'tester', userId: 7, soundName: 'Bell', soundId: 3 });
        push({ username: 'tester', userId: 7, soundName: 'Horn', soundId: 4 });

        const { entries } = useSoundboardFeedStore.getState();
        expect(again).toBe(first);
        expect(entries.map((entry) => [entry.soundId, entry.count])).toEqual([[4, 1], [3, 2]]);
    });
});

