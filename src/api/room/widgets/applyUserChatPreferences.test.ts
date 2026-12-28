import { describe, expect, it } from 'vitest';
import { applyUserChatPreferences, CHAT_OWN_NORMAL } from './applyUserChatPreferences';

const room = { mode: 0, weight: 0, speed: 2, distance: 50, protection: 1 };

describe('applyUserChatPreferences', () => {
    it('keeps the room settings when the user left both on the room default', () => {
        expect(applyUserChatPreferences(room, 1, 1)).toBe(room);
    });

    it('uses the user width and speed they picked', () => {
        expect(applyUserChatPreferences(room, 2, 0)).toEqual({ ...room, weight: 2, speed: 0 });
    });

    it('gives normal to a player who picked it, whatever the room says', () => {
        expect(applyUserChatPreferences(room, CHAT_OWN_NORMAL, CHAT_OWN_NORMAL)).toEqual({ ...room, weight: 1, speed: 1 });
    });

    it('ignores unknown values', () => {
        expect(applyUserChatPreferences(room, 7, -1)).toBe(room);
    });
});
