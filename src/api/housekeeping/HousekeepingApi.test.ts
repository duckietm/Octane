import { describe, expect, it } from 'vitest';
import { HousekeepingUserDetailEvent, mockEventDispatcher } from '../../octane-renderer.mock';
import { HOUSEKEEPING_NO_ANSWER_KEY, HousekeepingApi, housekeepingFailureKey } from './HousekeepingApi';

describe('housekeepingFailureKey', () => {
    it('explains a timeout as a server that did not answer', () => {
        expect(housekeepingFailureKey(new Error('timeout'), 'housekeeping.list.failed')).toBe(HOUSEKEEPING_NO_ANSWER_KEY);
    });

    it('keeps the fallback for any other failure', () => {
        expect(housekeepingFailureKey(new Error('aborted'), 'housekeeping.list.failed')).toBe('housekeeping.list.failed');
        expect(housekeepingFailureKey('boom', 'housekeeping.list.failed')).toBe('housekeeping.list.failed');
    });
});

/**
 * Every housekeeping lookup is answered by one shared detail event, so a waiter that
 * takes the first reply it sees resolves on another search's answer: the panel then
 * shows one account and acts on another.
 */
describe('housekeeping lookups match their own reply', () => {
    const detailEvent = (user: { id: number; username: string } | null) => {
        const event = new HousekeepingUserDetailEvent(() => undefined);

        (event as unknown as { getParser: () => unknown }).getParser = () => ({
            found: !!user,
            user: user
                ? {
                      ...user,
                      motto: '',
                      figure: '',
                      rank: 1,
                      rankName: '',
                      online: false,
                      lastOnlineAt: 0,
                      creditsBalance: 0,
                      ducketsBalance: 0,
                      diamondsBalance: 0,
                      email: '',
                      ipLast: '',
                      isBanned: false,
                      isMuted: false,
                      isTradeLocked: false,
                      accountCreatedAt: 0,
                      achievementScore: 0,
                      friendsCount: 0,
                      groupsCount: 0,
                      wornBadges: []
                  }
                : null
        });

        return event;
    };

    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

    it('leaves another user’s detail to the search that asked for it', async () => {
        const byId = HousekeepingApi.findUserById(7);
        const byName = HousekeepingApi.findUserByName('Bob');

        let idSettled = false;
        let nameSettled = false;

        void byId.then(() => {
            idSettled = true;
        });
        void byName.then(() => {
            nameSettled = true;
        });

        mockEventDispatcher.dispatchEvent(detailEvent({ id: 99, username: 'Carol' }) as never);
        await settle();

        expect(idSettled).toBe(false);
        expect(nameSettled).toBe(false);

        mockEventDispatcher.dispatchEvent(detailEvent({ id: 7, username: 'Alice' }) as never);
        mockEventDispatcher.dispatchEvent(detailEvent({ id: 12, username: 'bob' }) as never);

        // The name lookup compares the way the server resolves it: case-insensitively.
        expect(await byId).toMatchObject({ id: 7, username: 'Alice' });
        expect(await byName).toMatchObject({ id: 12, username: 'bob' });
    });

    it('settles on a not-found reply, which carries no user to compare', async () => {
        const pending = HousekeepingApi.findUserById(7);

        mockEventDispatcher.dispatchEvent(detailEvent(null) as never);

        expect(await pending).toBeNull();
    });
});
