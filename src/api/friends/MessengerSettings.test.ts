import { describe, expect, it } from 'vitest';
import { MessengerSettings, withClubFriendLimit } from './MessengerSettings';

describe('withClubFriendLimit', () => {
    it('raises the limit as soon as Habbo Club starts', () => {
        expect(withClubFriendLimit(new MessengerSettings(200, 200, 500), true).userFriendLimit).toBe(500);
    });

    it('goes back to the normal limit when Habbo Club ends', () => {
        expect(withClubFriendLimit(new MessengerSettings(500, 200, 500), false).userFriendLimit).toBe(200);
    });

    it('leaves a limit of its own alone', () => {
        const own = new MessengerSettings(800, 200, 500);

        expect(withClubFriendLimit(own, true)).toBe(own);
        expect(withClubFriendLimit(own, false)).toBe(own);
        expect(withClubFriendLimit(null, true)).toBeNull();
    });
});
