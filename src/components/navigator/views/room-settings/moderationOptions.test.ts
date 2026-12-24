import { describe, expect, it } from 'vitest';
import { moderationOptions, shownModerationOption } from './moderationOptions';

const values = (action: 'mute' | 'kick' | 'ban', isGroupRoom: boolean) => moderationOptions(action, isGroupRoom).map(([value]) => value);

describe('who may mute, kick and ban', () => {
    it('offers the choices of an ordinary room', () => {
        expect(values('mute', false)).toEqual([0, 1]);
        expect(values('kick', false)).toEqual([0, 1, 2]);
        expect(values('ban', false)).toEqual([0, 1]);
    });

    it('adds the group choices in a group room, as AIR does', () => {
        expect(values('mute', true)).toEqual([0, 1, 4, 5]);
        expect(values('kick', true)).toEqual([0, 1, 2, 4, 5]);
        expect(values('ban', true)).toEqual([0, 1, 4, 5]);
    });

    it('shows a group choice left behind by a deleted group as the same one without the admins', () => {
        expect(shownModerationOption(4, false)).toBe(0);
        expect(shownModerationOption(5, false)).toBe(1);
        expect(shownModerationOption(5, true)).toBe(5);
        expect(shownModerationOption(2, false)).toBe(2);
    });
});
