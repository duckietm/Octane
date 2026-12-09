import { afterEach, describe, expect, it } from 'vitest';
import { useSoundboardFeedStore } from './soundboardFeedStore';

describe('useSoundboardFeedStore', () => {
    afterEach(() => useSoundboardFeedStore.getState().clear());

    it('remembers the pad played last until it is cleared', () => {
        useSoundboardFeedStore.getState().push({ soundId: 3 });
        useSoundboardFeedStore.getState().push({ soundId: 4 });

        expect(useSoundboardFeedStore.getState().lastPlayed?.soundId).toBe(4);

        useSoundboardFeedStore.getState().clear();
        expect(useSoundboardFeedStore.getState().lastPlayed).toBeNull();
    });
});
