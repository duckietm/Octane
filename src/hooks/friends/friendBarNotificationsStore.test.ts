import { describe, expect, it } from 'vitest';
import { resetSession } from '../../api/octane/session/SessionLifecycle';
import { useFriendBarNotificationsStore } from './friendBarNotificationsStore';

describe('friend bar notifications store', () => {
    it("forgets the last player's dots when the session ends", () => {
        useFriendBarNotificationsStore.getState().receive(7, 1, 'hello');
        expect(useFriendBarNotificationsStore.getState().order).toEqual([7]);

        resetSession('ended');

        expect(useFriendBarNotificationsStore.getState().order).toEqual([]);
        expect(useFriendBarNotificationsStore.getState().byFriend).toEqual({});
    });
});
