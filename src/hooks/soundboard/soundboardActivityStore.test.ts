import { beforeEach, describe, expect, it } from 'vitest';
import { SOUNDBOARD_ACTIVITY_LIMIT, useSoundboardActivityStore } from './soundboardActivityStore';

describe('soundboard activity store', () => {
    beforeEach(() => useSoundboardActivityStore.getState().clear());

    it('keeps the newest plays first, up to the limit, each with its own key', () => {
        const { push } = useSoundboardActivityStore.getState();

        for (let index = 1; index <= SOUNDBOARD_ACTIVITY_LIMIT + 3; index++) {
            push({ at: index, userId: index, username: `user${index}`, soundId: index, soundName: 'Bell' });
        }

        const { entries } = useSoundboardActivityStore.getState();
        expect(entries).toHaveLength(SOUNDBOARD_ACTIVITY_LIMIT);
        expect(entries[0].username).toBe(`user${SOUNDBOARD_ACTIVITY_LIMIT + 3}`);
        expect(new Set(entries.map((entry) => entry.key)).size).toBe(SOUNDBOARD_ACTIVITY_LIMIT);
    });

    it('empties on clear', () => {
        useSoundboardActivityStore.getState().push({ at: 1, userId: 1, username: 'a', soundId: 1, soundName: 'Bell' });
        useSoundboardActivityStore.getState().clear();

        expect(useSoundboardActivityStore.getState().entries).toEqual([]);
    });
});
