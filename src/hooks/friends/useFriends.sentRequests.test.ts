/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { handlers, on } = vi.hoisted(() => {
    const handlers = new Map<unknown, (event: unknown) => void>();
    const on = (type: unknown, handler: (event: unknown) => void) => {
        for (const key of Array.isArray(type) ? type : [type]) handlers.set(key, handler);
    };
    return { handlers, on };
});

vi.mock('@octane/renderer', async (importOriginal) => {
    const real = await importOriginal<Record<string, unknown>>();
    const stubs = new Map<string, unknown>();
    // Classes the shared mock leaves out: only their identity matters here.
    const stub = (name: string) => {
        if (!stubs.has(name))
            stubs.set(
                name,
                class {
                    static readonly stubName = name;
                }
            );
        return stubs.get(name);
    };
    return new Proxy(real, {
        get: (target, prop: string) => (prop in target || prop === 'then' ? target[prop] : stub(prop)),
        has: (_, prop) => prop !== 'then'
    });
});
// The hook itself, without the shared host: one consumer is all this test needs.
vi.mock('@/state/useSharedHook', () => ({
    createSharedFieldsHook: (hook: () => unknown) => () => hook(),
    useSharedHook: (hook: () => unknown) => hook(),
    registerSharedHook: () => {}
}));
vi.mock('../events', () => ({ useMessageEvent: on, useOctaneEvent: on }));
vi.mock('../notification', () => ({ useNotificationActions: () => ({ simpleAlert: () => {}, showConfirm: () => {} }) }));
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    GetSessionDataManager: () => ({ userId: 1 }),
    SendMessageComposer: () => {}
}));

import { FriendListUpdateEvent, MessageErrorEvent, NewFriendRequestEvent } from '@octane/renderer';
import { FRIEND_REQUEST_ERROR_WINDOW_MS, useFriends } from './useFriends';

const listUpdate = (added: number[], removed: number[]) => ({
    getParser: () => ({ categories: [], updatedFriends: [], addedFriends: added.map((id) => ({ id })), removedFriendIds: removed })
});

describe('useFriends sent requests', () => {
    it('lets a user be asked again once the friendship ended', () => {
        const { result } = renderHook(() => useFriends());

        act(() => void result.current.requestFriend(7, 'seven'));
        expect(result.current.canRequestFriend(7)).toBe(false);

        // Accepted, then removed: "Add friend" stayed hidden for this user until the page was reloaded.
        act(() => handlers.get(FriendListUpdateEvent)(listUpdate([7], [])));
        act(() => handlers.get(FriendListUpdateEvent)(listUpdate([], [7])));

        expect(result.current.canRequestFriend(7)).toBe(true);
    });

    it('keeps a request pending while its user has not answered', () => {
        const { result } = renderHook(() => useFriends());

        act(() => void result.current.requestFriend(7, 'seven'));
        act(() => handlers.get(FriendListUpdateEvent)(listUpdate([8], [])));

        expect(result.current.canRequestFriend(7)).toBe(false);
    });

    describe('a friend error', () => {
        const error = (errorCode: number) => ({ getParser: () => ({ errorCode }) });
        const incoming = (requestId: number, requesterUserId: number) => ({
            getParser: () => ({ request: { requestId, requesterName: 'someone', figureString: '', requesterUserId } })
        });

        afterEach(() => vi.useRealTimers());

        it('takes back the request it answers', () => {
            const { result } = renderHook(() => useFriends());

            act(() => void result.current.requestFriend(7, 'seven'));
            act(() => handlers.get(MessageErrorEvent)(error(3)));

            expect(result.current.canRequestFriend(7)).toBe(true);
        });

        it('leaves the request alone when it answers an accept sent after it', () => {
            const { result } = renderHook(() => useFriends());

            act(() => handlers.get(NewFriendRequestEvent)(incoming(50, 9)));
            act(() => void result.current.requestFriend(7, 'seven'));
            act(() => result.current.requestResponse(50, true));
            act(() => handlers.get(MessageErrorEvent)(error(4)));

            expect(result.current.canRequestFriend(7)).toBe(false);
        });

        it('leaves the request alone when it comes long after it', () => {
            vi.useFakeTimers();

            const { result } = renderHook(() => useFriends());

            act(() => void result.current.requestFriend(7, 'seven'));
            act(() => vi.advanceTimersByTime(FRIEND_REQUEST_ERROR_WINDOW_MS));
            act(() => handlers.get(MessageErrorEvent)(error(1)));

            expect(result.current.canRequestFriend(7)).toBe(false);
        });
    });
});
