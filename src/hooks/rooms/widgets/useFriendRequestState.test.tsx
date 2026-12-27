/* @vitest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { friends } = vi.hoisted(() => ({
    friends: { requests: [] as { requesterUserId: number }[], dismissedRequestIds: [] as number[], newRequestIds: [] as number[] }
}));

vi.mock('../../../api', () => ({
    GetRoomSession: () => ({ userDataManager: { getUserData: (id: number) => (id < 10 ? { roomIndex: id + 100 } : null) } })
}));
vi.mock('../../friends', () => ({ useFriends: () => friends }));
vi.mock('../engine', () => ({ useUserAddedEvent: vi.fn(), useUserRemovedEvent: vi.fn() }));

import { useFriendRequestState } from './useFriendRequestState';

const shown = () => renderHook(() => useFriendRequestState()).result.current.displayedRequests.map((entry) => entry.request.requesterUserId);

describe('the friend request bubble in the room', () => {
    beforeEach(() => {
        friends.requests = [{ requesterUserId: 1 }, { requesterUserId: 2 }, { requesterUserId: 12 }];
        friends.dismissedRequestIds = [];
        friends.newRequestIds = [];
    });

    it('is not shown for a request that was waiting at login', () => {
        expect(shown()).toEqual([]);
    });

    it('is shown for a player in the room whose request just came in', () => {
        friends.newRequestIds = [2, 12];

        expect(shown()).toEqual([2]);
    });

    it('goes away once it is put aside', () => {
        friends.newRequestIds = [2];
        friends.dismissedRequestIds = [2];

        expect(shown()).toEqual([]);
    });
});
