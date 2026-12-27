/* @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    bubble: vi.fn(),
    send: vi.fn(),
    handlers: new Map<unknown, (event: unknown) => void>()
}));

vi.mock('@/state/useSharedHook', () => ({
    createSharedFieldsHook: (hook: () => unknown) => () => hook(),
    registerSharedHook: () => undefined,
    useSharedHook: (hook: () => unknown) => hook()
}));
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => {
        mocks.handlers.set(type, handler);
    }
}));
vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GetRewardTracksMessageComposer: class {},
    PurchaseRewardTrackPremiumMessageComposer: class {}
}));
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    SendMessageComposer: (composer: unknown) => mocks.send(composer)
}));
vi.mock('../notification', () => ({ useNotificationActions: () => ({ showSingleBubble: mocks.bubble, simpleAlert: vi.fn() }) }));

import { useRewardTracks } from './useRewardTracks';

const dispatch = async (type: unknown, parser: Record<string, unknown>) => {
    await act(async () => {
        mocks.handlers.get(type)({ getParser: () => parser });
    });
};

const fakeTrack = () => {
    const claimed = new Set<string>();

    return {
        id: 'intro',
        claimed,
        getPrize: (id: string) => ({ id, premium: false }),
        markPrizeClaimed: (id: string) => claimed.add(id),
        get claimablePrizeCount() {
            return claimed.has('p1') ? 0 : 1;
        }
    };
};

afterEach(() => {
    cleanup();
    mocks.bubble.mockClear();
    mocks.send.mockClear();
    mocks.handlers.clear();
});

describe('useRewardTracks claim result', () => {
    it('marks the prize claimed and shows one bubble outside the state update', async () => {
        const { RewardTracksMessageEvent, RewardTrackClaimResultMessageEvent } = await import('@octane/renderer');
        const track = fakeTrack();
        const { result } = renderHook(() => useRewardTracks(), { wrapper: StrictMode });

        await dispatch(RewardTracksMessageEvent, { disabled: false, reload: false, tracks: [track] });
        expect(result.current.unseenCount).toBe(1);

        mocks.bubble.mockClear();
        await dispatch(RewardTrackClaimResultMessageEvent, { trackId: 'intro', rewardId: 'p1', resultCode: 0 });

        expect(track.claimed.has('p1')).toBe(true);
        expect(result.current.unseenCount).toBe(0);
        expect(mocks.bubble).toHaveBeenCalledTimes(1);
        expect(mocks.bubble.mock.calls[0][3]).toBe('reward_track/open/intro');
    });

    it('shows nothing for a track it does not know', async () => {
        const { RewardTrackClaimResultMessageEvent } = await import('@octane/renderer');

        renderHook(() => useRewardTracks());
        await dispatch(RewardTrackClaimResultMessageEvent, { trackId: 'other', rewardId: 'p1', resultCode: 0 });

        expect(mocks.bubble).not.toHaveBeenCalled();
    });
});

// The views compare tracks by reference (the React Compiler caches on them): a track changed in place kept
// showing its old progress and prizes.
describe('useRewardTracks updates', () => {
    const cloneableTrack = (points: number, progress: number) => {
        const task = { id: 'talk', actionType: 'BUY_FROM_CATALOGUE', progressCount: progress };
        const track = {
            id: 'intro',
            points,
            task,
            claimablePrizeCount: 0,
            getTask: (id: string) => (id === 'talk' ? task : null),
            getPrize: () => null,
            markPrizeClaimed: vi.fn(),
            clone: () => cloneableTrack(track.points, task.progressCount)
        };

        return track;
    };

    it('replaces the track with a changed copy when progress arrives', async () => {
        const { RewardTracksMessageEvent, RewardTrackProgressMessageEvent } = await import('@octane/renderer');
        const track = cloneableTrack(10, 1);
        const { result } = renderHook(() => useRewardTracks());

        await dispatch(RewardTracksMessageEvent, { disabled: false, reload: false, tracks: [track] });
        await dispatch(RewardTrackProgressMessageEvent, { trackId: 'intro', taskId: 'talk', progressCount: 3, points: 25 });

        const shown = result.current.tracks[0] as unknown as ReturnType<typeof cloneableTrack>;

        expect(shown).not.toBe(track);
        expect(shown.points).toBe(25);
        expect(shown.task.progressCount).toBe(3);
        expect(track.points).toBe(10);
        expect(track.task.progressCount).toBe(1);
    });

    it('shows one bubble for each completed task level with the points it earned', async () => {
        const { RewardTracksMessageEvent, RewardTrackProgressMessageEvent } = await import('@octane/renderer');

        renderHook(() => useRewardTracks());

        await dispatch(RewardTracksMessageEvent, { disabled: false, reload: false, tracks: [cloneableTrack(10, 1)] });
        await dispatch(RewardTrackProgressMessageEvent, { trackId: 'intro', taskId: 'talk', progressCount: 2, points: 10 });
        expect(mocks.bubble).not.toHaveBeenCalled();

        await dispatch(RewardTrackProgressMessageEvent, { trackId: 'intro', taskId: 'talk', progressCount: 3, points: 25 });
        await dispatch(RewardTrackProgressMessageEvent, { trackId: 'intro', taskId: 'talk', progressCount: 4, points: 25 });

        expect(mocks.bubble).toHaveBeenCalledTimes(1);
        expect(mocks.bubble.mock.calls[0][0]).toContain('+15 points');
        expect(mocks.bubble.mock.calls[0][2]).toBeTruthy();
        expect(mocks.bubble.mock.calls[0][3]).toBe('reward_track/open/intro');
    });

    it('counts the points of two answers in one render apart', async () => {
        const { RewardTracksMessageEvent, RewardTrackProgressMessageEvent } = await import('@octane/renderer');

        renderHook(() => useRewardTracks());

        await dispatch(RewardTracksMessageEvent, { disabled: false, reload: false, tracks: [cloneableTrack(0, 0)] });
        await act(async () => {
            const progress = mocks.handlers.get(RewardTrackProgressMessageEvent);

            progress?.({ getParser: () => ({ trackId: 'intro', taskId: 'talk', progressCount: 1, points: 5 }) });
            progress?.({ getParser: () => ({ trackId: 'intro', taskId: 'talk', progressCount: 2, points: 12 }) });
        });

        expect(mocks.bubble.mock.calls.map(([message]) => message)).toEqual([expect.stringContaining('+5 points'), expect.stringContaining('+7 points')]);
    });

    it('shows no task bubble for a refreshed list or a track that is not loaded', async () => {
        const { RewardTracksMessageEvent, RewardTrackProgressMessageEvent } = await import('@octane/renderer');

        renderHook(() => useRewardTracks());

        await dispatch(RewardTrackProgressMessageEvent, { trackId: 'intro', taskId: 'talk', progressCount: 3, points: 25 });
        await dispatch(RewardTracksMessageEvent, { disabled: false, reload: false, tracks: [cloneableTrack(10, 1)] });
        await dispatch(RewardTracksMessageEvent, { disabled: false, reload: true, tracks: [cloneableTrack(40, 5)] });

        expect(mocks.bubble).not.toHaveBeenCalled();
    });

    it('shows a prize the server already paid as claimed', async () => {
        const { RewardTracksMessageEvent, RewardTrackClaimResultMessageEvent } = await import('@octane/renderer');
        const track = fakeTrack();
        const { result } = renderHook(() => useRewardTracks());

        await dispatch(RewardTracksMessageEvent, { disabled: false, reload: false, tracks: [track] });
        await dispatch(RewardTrackClaimResultMessageEvent, { trackId: 'intro', rewardId: 'p1', resultCode: 6 });

        expect(track.claimed.has('p1')).toBe(true);
        expect(result.current.unseenCount).toBe(0);
        expect(mocks.send).not.toHaveBeenCalled();
    });

    it('fetches the tracks again when a claim or purchase shows the screen is out of date', async () => {
        const { RewardTrackClaimResultMessageEvent, RewardTrackPremiumPurchaseResultMessageEvent } = await import('@octane/renderer');

        renderHook(() => useRewardTracks());

        await dispatch(RewardTrackClaimResultMessageEvent, { trackId: 'gone', rewardId: 'p1', resultCode: 2 });
        expect(mocks.send).toHaveBeenCalledTimes(1);
        // A failed claim still says why, even for a track the screen no longer knows.
        expect(mocks.bubble).toHaveBeenCalledTimes(1);

        await dispatch(RewardTrackPremiumPurchaseResultMessageEvent, { trackId: 'intro', resultCode: 5, points: 0 });
        expect(mocks.send).toHaveBeenCalledTimes(2);

        // Not enough credits changes nothing on the server: no refresh.
        await dispatch(RewardTrackPremiumPurchaseResultMessageEvent, { trackId: 'intro', resultCode: 7, points: 0 });
        expect(mocks.send).toHaveBeenCalledTimes(2);
    });
});

// A premium purchase the server never answered kept the card's Buy and Cancel disabled for good.
describe('useRewardTracks premium purchase', () => {
    it('gives the card back after a while without an answer', async () => {
        vi.useFakeTimers();
        try {
            const { result } = renderHook(() => useRewardTracks());

            act(() => result.current.purchasePremium('intro'));
            expect(result.current.pendingPurchase).toBe('intro');

            act(() => vi.advanceTimersByTime(14_999));
            expect(result.current.pendingPurchase).toBe('intro');

            act(() => vi.advanceTimersByTime(1));
            expect(result.current.pendingPurchase).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });
});
