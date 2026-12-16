import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    sent: [] as unknown[],
    replyHandler: null as ((event: unknown) => void) | null
}));

vi.mock('@octane/renderer', () => ({
    GetCommunication: () => ({ connection: { connectionState: { authenticated: true } } }),
    GetSessionDataManager: () => ({ userId: 7 }),
    GroupConfirmMemberRemoveEvent: class {},
    GroupConfirmRemoveMemberComposer: class {
        public constructor(
            public groupId: number,
            public userId: number
        ) {}
    },
    OctaneEventType: { CONNECTION_STATE_CHANGED: 'connection-state-changed' }
}));
vi.mock('../../api', () => ({ SendMessageComposer: (composer: unknown) => h.sent.push(composer) }));
vi.mock('../events', () => ({
    useMessageEvent: (_type: unknown, handler: (event: unknown) => void) => {
        h.replyHandler = handler;
    },
    useOctaneEvent: vi.fn()
}));

import { REQUEST_EXPIRY_MS, REQUEST_GAP_MS, useGroupMemberRemoval } from './useGroupMemberRemoval';

// The transaction and the last send time are module state: every test starts on a later clock, past any expiry.
let clock = 1_000_000;

beforeEach(() => {
    clock += 10 * (REQUEST_EXPIRY_MS + REQUEST_GAP_MS);
    vi.useFakeTimers();
    vi.setSystemTime(clock);
    h.sent.length = 0;
});

afterEach(() => vi.useRealTimers());

describe('one group member removal request at a time', () => {
    it('waits out the server rate limit after a reply instead of sending a request the server would drop', () => {
        const { result } = renderHook(() => useGroupMemberRemoval());

        expect(result.current.request(1, 20)).toBe(true);
        expect(result.current.claimReply(20)).toMatchObject({ groupId: 1, userId: 20 });

        vi.setSystemTime(Date.now() + 100);
        expect(result.current.request(1, 21)).toBe(false);

        vi.setSystemTime(Date.now() + REQUEST_GAP_MS);
        expect(result.current.request(1, 21)).toBe(true);
        expect(h.sent).toHaveLength(2);
    });

    it('lets an unanswered request expire instead of blocking every group window for the session', () => {
        const { result } = renderHook(() => useGroupMemberRemoval());

        expect(result.current.request(1, 20)).toBe(true);

        vi.setSystemTime(Date.now() + REQUEST_GAP_MS);
        expect(result.current.request(1, 21)).toBe(false);

        vi.setSystemTime(Date.now() + REQUEST_EXPIRY_MS);
        expect(result.current.claimReply(20)).toBeNull();
        expect(result.current.request(1, 21)).toBe(true);
        expect(result.current.claimReply(21)).toMatchObject({ userId: 21 });
    });

    it('still gives a reply only to the window that asked', () => {
        const asking = renderHook(() => useGroupMemberRemoval());
        const other = renderHook(() => useGroupMemberRemoval());

        expect(asking.result.current.request(1, 20)).toBe(true);
        expect(other.result.current.claimReply(20)).toBeNull();
        expect(asking.result.current.claimReply(20)).toMatchObject({ userId: 20 });
        act(() => undefined);
    });
});
